//
//  QRCodeModule.swift
//  AweREACT
//
//  Created by Rajesh Kumar on 22/09/25.
//

import Foundation
import UIKit
import React
import AVFoundation
import Vision

@objc(QRCodeModule)
class QRCodeModule: NSObject {
    
    // MARK: - QR Code Decoding from Image
    @objc func decodeQRCodeFromImage(_ imagePath: String,
                                   resolver: @escaping RCTPromiseResolveBlock,
                                   rejecter: @escaping RCTPromiseRejectBlock) {
        
        // Debug logging
        print("QRCodeModule: Starting QR decode for path: \(imagePath)")
        
        // Validate image path
        guard !imagePath.isEmpty else {
            rejecter("INVALID_PATH", "Image path cannot be empty", nil)
            return
        }
        
        // Clean the path - handle both file:// and regular paths
        var cleanPath = imagePath
        if cleanPath.hasPrefix("file://") {
            cleanPath = String(cleanPath.dropFirst(7)) // Remove "file://"
        }
        
        print("QRCodeModule: Cleaned path: \(cleanPath)")
        
        // Check if file exists
        guard FileManager.default.fileExists(atPath: cleanPath) else {
            rejecter("FILE_NOT_FOUND", "Image file does not exist at path: \(cleanPath)", nil)
            return
        }
        
        // Load image from path with multiple attempts
        var image: UIImage?
        
        // Try loading with file path first
        image = UIImage(contentsOfFile: cleanPath)
        
        // If that fails, try with URL
        if image == nil {
            if let url = URL(string: imagePath),
               let data = try? Data(contentsOf: url) {
                image = UIImage(data: data)
            }
        }
        
        // If still nil, try original path
        if image == nil {
            image = UIImage(contentsOfFile: imagePath)
        }
        
        guard let loadedImage = image else {
            rejecter("INVALID_IMAGE", "Unable to load image from any attempted path. Tried: \(imagePath), \(cleanPath)", nil)
            return
        }
        
        print("QRCodeModule: Successfully loaded image with size: \(loadedImage.size)")
        
        // Convert UIImage to CIImage with multiple methods
        var ciImage: CIImage?
        
        // Method 1: Direct conversion
        ciImage = CIImage(image: loadedImage)
        
        // Method 2: If direct conversion fails, try with CGImage
        if ciImage == nil, let cgImage = loadedImage.cgImage {
            ciImage = CIImage(cgImage: cgImage)
        }
        
        // Method 3: If still nil, try creating from data
        if ciImage == nil, let imageData = loadedImage.jpegData(compressionQuality: 1.0) {
            ciImage = CIImage(data: imageData)
        }
        
        guard let finalCIImage = ciImage else {
            rejecter("IMAGE_CONVERSION_ERROR", "Unable to convert image to CIImage using any method", nil)
            return
        }
        
        print("QRCodeModule: Successfully converted to CIImage with extent: \(finalCIImage.extent)")
        
        // Process QR code detection
        processQRCodeDetection(ciImage: finalCIImage, resolver: resolver, rejecter: rejecter)
    }
    
    // MARK: - QR Code Processing
    private func processQRCodeDetection(ciImage: CIImage,
                                      resolver: @escaping RCTPromiseResolveBlock,
                                      rejecter: @escaping RCTPromiseRejectBlock) {
        
        // Debug: Log image dimensions
        print("QRCodeModule: Processing image with size: \(ciImage.extent)")
        
        // First try with original image
        performVisionDetection(on: ciImage, label: "original", resolver: resolver, rejecter: rejecter) { [weak self] success in
            if !success {
                print("QRCodeModule: Original image failed, trying enhanced image")
                // Try with enhanced image
                let enhancedImage = self?.enhanceImageForDetection(ciImage) ?? ciImage
                self?.performVisionDetection(on: enhancedImage, label: "enhanced", resolver: resolver, rejecter: rejecter) { success in
                    if !success {
                        print("QRCodeModule: Enhanced image failed, trying legacy method")
                        // Try legacy method as final fallback
                        self?.processQRCodeDetectionLegacy(ciImage: ciImage, resolver: resolver, rejecter: rejecter)
                    }
                }
            }
        }
    }
    
    // MARK: - Vision Detection Helper
    private func performVisionDetection(on ciImage: CIImage,
                                      label: String,
                                      resolver: @escaping RCTPromiseResolveBlock,
                                      rejecter: @escaping RCTPromiseRejectBlock,
                                      completion: @escaping (Bool) -> Void) {
        
        print("QRCodeModule: Trying Vision detection on \(label) image")
        
        // Create VNImageRequestHandler
        let requestHandler = VNImageRequestHandler(ciImage: ciImage, options: [:])
        
        // Create barcode detection request with comprehensive symbologies
        let barcodeRequest = VNDetectBarcodesRequest { [weak self] (request, error) in
            let success = self?.handleVisionResult(request: request, error: error, label: label, resolver: resolver, rejecter: rejecter) ?? false
            completion(success)
        }
        
        // Set all possible symbologies for better detection
        if #available(iOS 11.0, *) {
            barcodeRequest.symbologies = [
                .qr,
                .dataMatrix,
                .pdf417,
                .aztec,
                .upce,
                .code39,
                .code93,
                .code128,
                .ean8,
                .ean13,
                .i2of5,
                .itf14
            ]
        }
        
        // Perform the request
        do {
            try requestHandler.perform([barcodeRequest])
        } catch {
            print("QRCodeModule: Vision detection failed for \(label): \(error.localizedDescription)")
            completion(false)
        }
    }
    
    // MARK: - Handle Vision Result
    private func handleVisionResult(request: VNRequest,
                                  error: Error?,
                                  label: String,
                                  resolver: @escaping RCTPromiseResolveBlock,
                                  rejecter: @escaping RCTPromiseRejectBlock) -> Bool {
        
        if let error = error {
            print("QRCodeModule: Vision error for \(label): \(error.localizedDescription)")
            return false
        }
        
        guard let observations = request.results as? [VNBarcodeObservation] else {
            print("QRCodeModule: No barcode observations for \(label)")
            return false
        }
        
        print("QRCodeModule: Found \(observations.count) barcode observations for \(label)")
        
        if observations.isEmpty {
            return false
        }
        
        // Process all found barcodes
        var allResults: [[String: Any]] = []
        
        for (index, observation) in observations.enumerated() {
            print("QRCodeModule: [\(label)] Processing observation \(index + 1)")
            print("QRCodeModule: [\(label)] Symbology: \(observation.symbology.rawValue)")
            print("QRCodeModule: [\(label)] Confidence: \(observation.confidence)")
            
            if let payloadString = observation.payloadStringValue {
                print("QRCodeModule: [\(label)] Found barcode content: '\(payloadString)'")
                let barcodeData: [String: Any] = [
                    "data": payloadString,
                    "type": observation.symbology.rawValue,
                    "confidence": observation.confidence,
                    "method": "Vision Framework (\(label))",
                    "bounds": [
                        "x": observation.boundingBox.origin.x,
                        "y": observation.boundingBox.origin.y,
                        "width": observation.boundingBox.size.width,
                        "height": observation.boundingBox.size.height
                    ]
                ]
                allResults.append(barcodeData)
            } else {
                print("QRCodeModule: [\(label)] Observation \(index + 1) has no payload string")
            }
        }
        
        if allResults.isEmpty {
            print("QRCodeModule: [\(label)] Found observations but no readable content")
            return false
        } else {
            print("QRCodeModule: [\(label)] Successfully decoded \(allResults.count) barcodes")
            resolver([
                "success": true,
                "message": "Barcode(s) successfully decoded with Vision framework (\(label))",
                "data": allResults.count == 1 ? allResults.first!["data"] : allResults,
                "count": allResults.count,
                "allResults": allResults,
                "method": "Vision Framework (\(label))"
            ])
            return true
        }
    }
    
    // MARK: - Image Enhancement (Improved)
    private func enhanceImageForDetection(_ ciImage: CIImage) -> CIImage {
        var processedImage = ciImage
        
        // Convert to grayscale first for better contrast
        if let grayscaleFilter = CIFilter(name: "CIPhotoEffectMono") {
            grayscaleFilter.setValue(processedImage, forKey: kCIInputImageKey)
            if let outputImage = grayscaleFilter.outputImage {
                processedImage = outputImage
            }
        }
        
        // Apply exposure adjustment
        if let exposureFilter = CIFilter(name: "CIExposureAdjust") {
            exposureFilter.setValue(processedImage, forKey: kCIInputImageKey)
            exposureFilter.setValue(1.0, forKey: kCIInputEVKey) // Increase exposure
            if let outputImage = exposureFilter.outputImage {
                processedImage = outputImage
            }
        }
        
        // Apply strong contrast enhancement
        if let contrastFilter = CIFilter(name: "CIColorControls") {
            contrastFilter.setValue(processedImage, forKey: kCIInputImageKey)
            contrastFilter.setValue(2.0, forKey: kCIInputContrastKey) // Strong contrast
            contrastFilter.setValue(0.0, forKey: kCIInputSaturationKey) // Remove color
            contrastFilter.setValue(0.2, forKey: kCIInputBrightnessKey) // Slight brightness
            if let outputImage = contrastFilter.outputImage {
                processedImage = outputImage
            }
        }
        
        // Apply unsharp mask for edge enhancement
        if let unsharpFilter = CIFilter(name: "CIUnsharpMask") {
            unsharpFilter.setValue(processedImage, forKey: kCIInputImageKey)
            unsharpFilter.setValue(0.5, forKey: kCIInputRadiusKey)
            unsharpFilter.setValue(1.0, forKey: kCIInputIntensityKey)
            if let outputImage = unsharpFilter.outputImage {
                processedImage = outputImage
            }
        }
        
        return processedImage
    }
    
    // MARK: - Legacy Detection Method (Enhanced)
    private func processQRCodeDetectionLegacy(ciImage: CIImage,
                                            resolver: @escaping RCTPromiseResolveBlock,
                                            rejecter: @escaping RCTPromiseRejectBlock) {
        
        print("QRCodeModule: Using enhanced legacy CIDetector method")
        
        // Create multiple detectors with different settings
        let detectorOptions = [
            [CIDetectorAccuracy: CIDetectorAccuracyHigh],
            [CIDetectorAccuracy: CIDetectorAccuracyLow],
            [CIDetectorAccuracy: CIDetectorAccuracyHigh, CIDetectorTracking: true]
        ]
        
        var allFeatures: [CIFeature] = []
        
        for (index, options) in detectorOptions.enumerated() {
            guard let detector = CIDetector(ofType: CIDetectorTypeQRCode, context: nil, options: options) else {
                continue
            }
            
            print("QRCodeModule: Trying detector configuration \(index + 1)")
            
            // Try with original image
            let originalFeatures = detector.features(in: ciImage)
            print("QRCodeModule: Detector \(index + 1) found \(originalFeatures.count) features in original image")
            allFeatures.append(contentsOf: originalFeatures)
            
            // Try with enhanced image
            let enhancedImage = enhanceImageForDetection(ciImage)
            let enhancedFeatures = detector.features(in: enhancedImage)
            print("QRCodeModule: Detector \(index + 1) found \(enhancedFeatures.count) features in enhanced image")
            allFeatures.append(contentsOf: enhancedFeatures)
            
            // Try with different image transformations
            let scaledImage = ciImage.transformed(by: CGAffineTransform(scaleX: 2.0, y: 2.0))
            let scaledFeatures = detector.features(in: scaledImage)
            print("QRCodeModule: Detector \(index + 1) found \(scaledFeatures.count) features in scaled image")
            allFeatures.append(contentsOf: scaledFeatures)
        }
        
        print("QRCodeModule: Total features found across all methods: \(allFeatures.count)")
        
        if allFeatures.isEmpty {
            resolver([
                "success": false,
                "message": "No QR code found using any detection method (Vision + Legacy)",
                "data": NSNull(),
                "methodsTried": ["Vision Framework (original)", "Vision Framework (enhanced)", "CIDetector (multiple configurations)"]
            ])
            return
        }
        
        processLegacyFeatures(allFeatures, resolver: resolver, rejecter: rejecter)
    }
    
    // MARK: - Process Legacy Features (Enhanced)
    private func processLegacyFeatures(_ features: [CIFeature],
                                     resolver: @escaping RCTPromiseResolveBlock,
                                     rejecter: @escaping RCTPromiseRejectBlock) {
        
        var qrResults: [[String: Any]] = []
        var processedContent: Set<String> = [] // Avoid duplicates
        
        for (index, feature) in features.enumerated() {
            if let qrFeature = feature as? CIQRCodeFeature,
               let messageString = qrFeature.messageString {
                
                // Avoid duplicate content
                if processedContent.contains(messageString) {
                    continue
                }
                processedContent.insert(messageString)
                
                print("QRCodeModule: [Legacy] Found QR code content: '\(messageString)'")
                let qrData: [String: Any] = [
                    "data": messageString,
                    "type": "QR_CODE",
                    "method": "CIDetector (Legacy)",
                    "bounds": [
                        "x": qrFeature.bounds.origin.x,
                        "y": qrFeature.bounds.origin.y,
                        "width": qrFeature.bounds.size.width,
                        "height": qrFeature.bounds.size.height
                    ]
                ]
                qrResults.append(qrData)
            }
        }
        
        if qrResults.isEmpty {
            resolver([
                "success": false,
                "message": "QR codes detected but unable to decode content using any method",
                "data": NSNull(),
                "featuresFound": features.count
            ])
        } else {
            resolver([
                "success": true,
                "message": "QR code(s) successfully decoded using CIDetector legacy method",
                "data": qrResults.count == 1 ? qrResults.first!["data"] : qrResults,
                "count": qrResults.count,
                "allResults": qrResults,
                "method": "CIDetector (Legacy)"
            ])
        }
    }
    
    // MARK: - Additional Detection Method using Core Image
    @objc func decodeQRWithMultipleMethods(_ imagePath: String,
                                         resolver: @escaping RCTPromiseResolveBlock,
                                         rejecter: @escaping RCTPromiseRejectBlock) {
        
        print("QRCodeModule: Starting comprehensive QR decode with all methods")
        
        // Validate and load image (same as main method)
        guard !imagePath.isEmpty else {
            rejecter("INVALID_PATH", "Image path cannot be empty", nil)
            return
        }
        
        var cleanPath = imagePath
        if cleanPath.hasPrefix("file://") {
            cleanPath = String(cleanPath.dropFirst(7))
        }
        
        guard FileManager.default.fileExists(atPath: cleanPath) else {
            rejecter("FILE_NOT_FOUND", "Image file does not exist at path: \(cleanPath)", nil)
            return
        }
        
        guard let image = UIImage(contentsOfFile: cleanPath),
              let ciImage = CIImage(image: image) else {
            rejecter("INVALID_IMAGE", "Unable to load or convert image", nil)
            return
        }
        
        // Try multiple image preprocessing approaches
        let imageVariations = [
            ("original", ciImage),
            ("enhanced", enhanceImageForDetection(ciImage)),
            ("grayscale", applyGrayscale(ciImage)),
            ("high_contrast", applyHighContrast(ciImage)),
            ("inverted", applyInversion(ciImage))
        ]
        
        var allResults: [[String: Any]] = []
        
        for (label, testImage) in imageVariations {
            print("QRCodeModule: Testing \(label) image variation")
            
            // Try CIDetector
            if let detector = CIDetector(ofType: CIDetectorTypeQRCode,
                                       context: nil,
                                       options: [CIDetectorAccuracy: CIDetectorAccuracyHigh]) {
                let features = detector.features(in: testImage)
                
                for feature in features {
                    if let qrFeature = feature as? CIQRCodeFeature,
                       let content = qrFeature.messageString {
                        let result: [String: Any] = [
                            "data": content,
                            "method": "CIDetector (\(label))",
                            "type": "QR_CODE"
                        ]
                        allResults.append(result)
                        print("QRCodeModule: Found QR with \(label): \(content)")
                    }
                }
            }
        }
        
        // Remove duplicates based on content
        let uniqueResults = allResults.reduce(into: [[String: Any]]()) { result, item in
            let content = item["data"] as? String ?? ""
            if !result.contains(where: { ($0["data"] as? String) == content }) {
                result.append(item)
            }
        }
        
        if uniqueResults.isEmpty {
            resolver([
                "success": false,
                "message": "No QR codes found using comprehensive detection methods",
                "methodsTried": imageVariations.map { $0.0 }
            ])
        } else {
            resolver([
                "success": true,
                "message": "QR code(s) found using comprehensive detection",
                "data": uniqueResults.count == 1 ? uniqueResults.first!["data"] : uniqueResults,
                "count": uniqueResults.count,
                "allResults": uniqueResults
            ])
        }
    }
    
    // MARK: - Additional Image Processing Methods
    private func applyGrayscale(_ ciImage: CIImage) -> CIImage {
        guard let filter = CIFilter(name: "CIPhotoEffectMono") else { return ciImage }
        filter.setValue(ciImage, forKey: kCIInputImageKey)
        return filter.outputImage ?? ciImage
    }
    
    private func applyHighContrast(_ ciImage: CIImage) -> CIImage {
        guard let filter = CIFilter(name: "CIColorControls") else { return ciImage }
        filter.setValue(ciImage, forKey: kCIInputImageKey)
        filter.setValue(3.0, forKey: kCIInputContrastKey)
        filter.setValue(0.0, forKey: kCIInputSaturationKey)
        return filter.outputImage ?? ciImage
    }
    
    private func applyInversion(_ ciImage: CIImage) -> CIImage {
        guard let filter = CIFilter(name: "CIColorInvert") else { return ciImage }
        filter.setValue(ciImage, forKey: kCIInputImageKey)
        return filter.outputImage ?? ciImage
    }
    
    // MARK: - Handle Detection Result
    private func handleBarcodeDetectionResult(request: VNRequest,
                                            error: Error?,
                                            resolver: @escaping RCTPromiseResolveBlock,
                                            rejecter: @escaping RCTPromiseRejectBlock) {
        
        // Check for errors
        if let error = error {
            print("QRCodeModule: Vision error: \(error.localizedDescription)")
            rejecter("VISION_ERROR", "Vision framework error: \(error.localizedDescription)", error)
            return
        }
        
        // Get barcode observations
        guard let observations = request.results as? [VNBarcodeObservation] else {
            print("QRCodeModule: No barcode observations found")
            rejecter("NO_RESULTS", "No barcode observations found", nil)
            return
        }
        
        print("QRCodeModule: Found \(observations.count) barcode observations")
        
        // Check if any QR codes were found
        if observations.isEmpty {
            print("QRCodeModule: No observations, trying legacy method")
            resolver([
                "success": false,
                "message": "No QR code found in the image with Vision framework",
                "data": NSNull()
            ])
            return
        }
        
        // Process all found QR codes
        var qrCodeResults: [[String: Any]] = []
        
        for (index, observation) in observations.enumerated() {
            print("QRCodeModule: Processing observation \(index + 1)")
            print("QRCodeModule: Observation symbology: \(observation.symbology.rawValue)")
            print("QRCodeModule: Observation confidence: \(observation.confidence)")
            
            if let payloadString = observation.payloadStringValue {
                print("QRCodeModule: Found QR code content: '\(payloadString)'")
                let qrData: [String: Any] = [
                    "data": payloadString,
                    "type": "QR_CODE",
                    "confidence": observation.confidence,
                    "symbology": observation.symbology.rawValue,
                    "bounds": [
                        "x": observation.boundingBox.origin.x,
                        "y": observation.boundingBox.origin.y,
                        "width": observation.boundingBox.size.width,
                        "height": observation.boundingBox.size.height
                    ]
                ]
                qrCodeResults.append(qrData)
            } else {
                print("QRCodeModule: Observation \(index + 1) has no payload string")
            }
        }
        
        // Return results
        if qrCodeResults.isEmpty {
            print("QRCodeModule: Found observations but no readable content")
            resolver([
                "success": false,
                "message": "QR codes detected but unable to decode content from Vision framework",
                "data": NSNull(),
                "observationCount": observations.count
            ])
        } else {
            print("QRCodeModule: Successfully decoded \(qrCodeResults.count) QR codes")
            resolver([
                "success": true,
                "message": "QR code(s) successfully decoded with Vision framework",
                "data": qrCodeResults.count == 1 ? qrCodeResults.first!["data"] : qrCodeResults,
                "count": qrCodeResults.count,
                "allResults": qrCodeResults
            ])
        }
    }
    
    // MARK: - Alternative method using CIDetector (iOS 11+ compatible)
    @objc func decodeQRCodeFromImageLegacy(_ imagePath: String,
                                         resolver: @escaping RCTPromiseResolveBlock,
                                         rejecter: @escaping RCTPromiseRejectBlock) {
        
        // Validate image path
        guard !imagePath.isEmpty else {
            rejecter("INVALID_PATH", "Image path cannot be empty", nil)
            return
        }
        
        let cleanPath = imagePath.replacingOccurrences(of: "file://", with: "")
        
        guard FileManager.default.fileExists(atPath: cleanPath) else {
            rejecter("FILE_NOT_FOUND", "Image file does not exist at path: \(cleanPath)", nil)
            return
        }
        
        guard let image = UIImage(contentsOfFile: cleanPath),
              let ciImage = CIImage(image: image) else {
            rejecter("INVALID_IMAGE", "Unable to load or convert image", nil)
            return
        }
        
        // Create CIDetector for QR codes
        let detector = CIDetector(ofType: CIDetectorTypeQRCode,
                                 context: nil,
                                 options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
        
        guard let qrDetector = detector else {
            rejecter("DETECTOR_ERROR", "Unable to create QR code detector", nil)
            return
        }
        
        // Detect features
        let features = qrDetector.features(in: ciImage)
        
        if features.isEmpty {
            resolver([
                "success": false,
                "message": "No QR code found in the image",
                "data": NSNull()
            ])
            return
        }
        
        var qrResults: [[String: Any]] = []
        
        for feature in features {
            if let qrFeature = feature as? CIQRCodeFeature,
               let messageString = qrFeature.messageString {
                let qrData: [String: Any] = [
                    "data": messageString,
                    "type": "QR_CODE",
                    "bounds": [
                        "x": qrFeature.bounds.origin.x,
                        "y": qrFeature.bounds.origin.y,
                        "width": qrFeature.bounds.size.width,
                        "height": qrFeature.bounds.size.height
                    ]
                ]
                qrResults.append(qrData)
            }
        }
        
        if qrResults.isEmpty {
            resolver([
                "success": false,
                "message": "QR codes detected but unable to decode content",
                "data": NSNull()
            ])
        } else {
            resolver([
                "success": true,
                "message": "QR code(s) successfully decoded",
                "data": qrResults.count == 1 ? qrResults.first!["data"] : qrResults,
                "count": qrResults.count,
                "allResults": qrResults
            ])
        }
    }
    
    // MARK: - Utility Methods
    @objc func getSupportedFormats(_ resolver: @escaping RCTPromiseResolveBlock,
                                  rejecter: @escaping RCTPromiseRejectBlock) {
        let supportedFormats = [
            "QR_CODE": "QR Code",
            "DATA_MATRIX": "Data Matrix",
            "UPC_E": "UPC-E",
            "UPC_A": "UPC-A",
            "EAN_8": "EAN-8",
            "EAN_13": "EAN-13",
            "CODE_128": "Code 128",
            "CODE_93": "Code 93",
            "CODE_39": "Code 39",
            "CODABAR": "Codabar",
            "ITF": "ITF",
            "PDF417": "PDF417",
            "AZTEC": "Aztec"
        ]
        
        resolver(supportedFormats)
    }
    
    // MARK: - React Native Module Setup
    @objc static func requiresMainQueueSetup() -> Bool {
        return false
    }
    
    @objc static func moduleName() -> String {
        return "QRCodeModule"
    }
}
