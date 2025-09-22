//
//  QRCodeModule.m
//  AweREACT
//
//  Created by Rajesh Kumar on 22/09/25.
//

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(QRCodeModule, NSObject)

// Main QR code decoding method using Vision framework (iOS 11+)
RCT_EXTERN_METHOD(decodeQRCodeFromImage:(NSString *)imagePath
                  resolver:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Legacy method using CIDetector (fallback)
RCT_EXTERN_METHOD(decodeQRCodeFromImageLegacy:(NSString *)imagePath
                  resolver:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Comprehensive method that tries all detection approaches
RCT_EXTERN_METHOD(decodeQRWithMultipleMethods:(NSString *)imagePath
                  resolver:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Utility method to get supported barcode formats
RCT_EXTERN_METHOD(getSupportedFormats:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

@end
