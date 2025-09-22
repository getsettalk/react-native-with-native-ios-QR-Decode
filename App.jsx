import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  NativeModules, 
  Alert,
  ActivityIndicator,
  ScrollView
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

const { QRCodeModule } = NativeModules;

const App = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [qrResult, setQrResult] = useState(null);

  // Image picker options
  const imagePickerOptions = {
    mediaType: 'photo',
    includeBase64: false,
    maxHeight: 2000,
    maxWidth: 2000,
    quality: 1,
  };

  // Handle image selection from gallery
  const selectImageFromGallery = () => {
    launchImageLibrary(imagePickerOptions, (response) => {
      if (response.didCancel) {
        console.log('User cancelled image picker');
      } else if (response.error) {
        console.log('ImagePicker Error: ', response.error);
        Alert.alert('Error', 'Failed to select image');
      } else if (response.assets && response.assets[0]) {
        const imagePath = response.assets[0].uri;
        decodeQRFromImage(imagePath);
      }
    });
  };

  // Handle image capture from camera
  const captureImageFromCamera = () => {
    launchCamera(imagePickerOptions, (response) => {
      if (response.didCancel) {
        console.log('User cancelled camera');
      } else if (response.error) {
        console.log('Camera Error: ', response.error);
        Alert.alert('Error', 'Failed to capture image');
      } else if (response.assets && response.assets[0]) {
        const imagePath = response.assets[0].uri;
        decodeQRFromImage(imagePath);
      }
    });
  };

  // Decode QR code from image using native module
  const decodeQRFromImage = async (imagePath) => {
    if (!imagePath) {
      Alert.alert('Error', 'Invalid image path');
      return;
    }

    console.log('Original image path:', imagePath);
    
    setIsLoading(true);
    setQrResult(null);

    try {
      // Call the native QR code decoder
      const result = await QRCodeModule.decodeQRCodeFromImage(imagePath);
      
      console.log('QR Decode Result:', result);
      
      if (result.success) {
        setQrResult(result);
        Alert.alert(
          'QR Code Found!', 
          `Content: ${typeof result.data === 'string' ? result.data : JSON.stringify(result.data)}`,
          [{ text: 'OK' }]
        );
      } else {
        // If Vision framework fails, try legacy method
        console.log('Vision framework failed, trying legacy method...');
        try {
          const legacyResult = await QRCodeModule.decodeQRCodeFromImageLegacy(imagePath);
          console.log('Legacy QR Decode Result:', legacyResult);
          
          if (legacyResult.success) {
            setQrResult(legacyResult);
            Alert.alert(
              'QR Code Found (Legacy)!', 
              `Content: ${typeof legacyResult.data === 'string' ? legacyResult.data : JSON.stringify(legacyResult.data)}`,
              [{ text: 'OK' }]
            );
          } else {
            Alert.alert('No QR Code Found', `Both methods failed:\n1. ${result.message}\n2. ${legacyResult.message}`);
            setQrResult({ 
              success: false, 
              message: `Vision: ${result.message} | Legacy: ${legacyResult.message}`,
              bothMethodsTried: true
            });
          }
        } catch (legacyError) {
          console.error('Legacy method also failed:', legacyError);
          Alert.alert('No QR Code Found', result.message);
          setQrResult({ success: false, message: result.message });
        }
      }
    } catch (error) {
      console.error('QR Decode Error:', error);
      Alert.alert('Error', `Failed to decode QR code: ${error.message || error}`);
      setQrResult({ success: false, error: error.message || 'Unknown error' });
    } finally {
      setIsLoading(false);
    }
  };

  // Test comprehensive detection method
  const testComprehensiveMethod = () => {
    launchImageLibrary(imagePickerOptions, async (response) => {
      if (response.didCancel || response.error || !response.assets?.[0]) {
        return;
      }

      const imagePath = response.assets[0].uri;
      setIsLoading(true);
      setQrResult(null);

      try {
        console.log('Testing comprehensive method...');
        const result = await QRCodeModule.decodeQRWithMultipleMethods(imagePath);
        console.log('Comprehensive result:', result);
        
        if (result.success) {
          setQrResult(result);
          Alert.alert(
            'QR Code Found (Comprehensive)!', 
            `Method: ${result.allResults?.[0]?.method || 'Unknown'}\nContent: ${typeof result.data === 'string' ? result.data : JSON.stringify(result.data)}`,
            [{ text: 'OK' }]
          );
        } else {
          Alert.alert('No QR Code Found', `Comprehensive scan failed:\n${result.message}`);
          setQrResult({ success: false, message: result.message, comprehensive: true });
        }
      } catch (error) {
        console.error('Comprehensive method error:', error);
        Alert.alert('Error', `Comprehensive scan failed: ${error.message}`);
        setQrResult({ success: false, error: error.message });
      } finally {
        setIsLoading(false);
      }
    });
  };

  // Get supported barcode formats
  const getSupportedFormats = async () => {
    try {
      const formats = await QRCodeModule.getSupportedFormats();
      console.log('Supported formats:', formats);
      Alert.alert('Supported Formats', Object.values(formats).join(', '));
    } catch (error) {
      console.error('Error getting formats:', error);
      Alert.alert('Error', 'Failed to get supported formats');
    }
  };

  // Test with legacy method (fallback)
  const testLegacyMethod = async (imagePath) => {
    if (!imagePath) {
      Alert.alert('Error', 'Please select an image first');
      return;
    }

    setIsLoading(true);
    
    try {
      const result = await QRCodeModule.decodeQRCodeFromImageLegacy(imagePath);
      console.log('Legacy QR Decode Result:', result);
      Alert.alert('Legacy Method Result', JSON.stringify(result, null, 2));
    } catch (error) {
      console.error('Legacy method error:', error);
      Alert.alert('Error', `Legacy method failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>QR Code Scanner</Text>
        <Text style={styles.subtitle}>Select an image containing a QR code</Text>
      </View>

      {/* Loading indicator */}
      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00ff99" />
          <Text style={styles.loadingText}>Decoding QR code...</Text>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.button, styles.galleryButton]} 
          onPress={selectImageFromGallery}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>📷 Select from Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.button, styles.cameraButton]} 
          onPress={captureImageFromCamera}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>📸 Capture Photo</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.button, styles.infoButton]} 
          onPress={getSupportedFormats}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>ℹ️ Supported Formats</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.button, styles.comprehensiveButton]} 
          onPress={testComprehensiveMethod}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>🔍 Comprehensive Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Result display */}
      {qrResult && (
        <View style={styles.resultContainer}>
          <Text style={styles.resultTitle}>
            {qrResult.success ? '✅ QR Code Result' : '❌ No QR Code Found'}
          </Text>
          
          {qrResult.success ? (
            <View style={styles.successResult}>
              <Text style={styles.resultLabel}>Content:</Text>
              <Text style={styles.resultData}>
                {typeof qrResult.data === 'string' 
                  ? qrResult.data 
                  : JSON.stringify(qrResult.data, null, 2)}
              </Text>
              
              {qrResult.count > 1 && (
                <>
                  <Text style={styles.resultLabel}>Total QR codes found: {qrResult.count}</Text>
                  <Text style={styles.resultLabel}>All Results:</Text>
                  <Text style={styles.resultData}>
                    {JSON.stringify(qrResult.allResults, null, 2)}
                  </Text>
                </>
              )}
            </View>
          ) : (
            <View style={styles.errorResult}>
              <Text style={styles.errorText}>
                {qrResult.message || qrResult.error || 'Unknown error'}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Original auth module buttons */}
      <View style={styles.authButtonContainer}>
        <Text style={styles.authTitle}>Auth Module Demo</Text>
        <View style={styles.authButtons}>
          <TouchableOpacity 
            style={[styles.button, styles.authButton]} 
            onPress={() => NativeModules.AuthModule.openLoginScreen()}
          >
            <Text style={styles.buttonText}>Show SignIn Screen</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.button, styles.authButton, {backgroundColor:'rgba(49, 71, 230, 1)'}]} 
            onPress={() => NativeModules.AuthModule.openSignUpScreen()}
          >
            <Text style={styles.buttonText}>Show SignUp Screen</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1d1f',
  },
  contentContainer: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#ccc',
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    color: '#00ff99',
    marginTop: 10,
    fontSize: 16,
  },
  buttonContainer: {
    marginBottom: 20,
  },
  button: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginBottom: 12,
  },
  galleryButton: {
    backgroundColor: 'rgba(0, 255, 166, 1)',
  },
  cameraButton: {
    backgroundColor: 'rgba(255, 165, 0, 1)',
  },
  infoButton: {
    backgroundColor: 'rgba(100, 149, 237, 1)',
  },
  comprehensiveButton: {
    backgroundColor: 'rgba(255, 20, 147, 1)',
  },
  authButton: {
    backgroundColor: 'rgba(0, 255, 166, 1)',
    flex: 1,
    marginHorizontal: 5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  resultContainer: {
    backgroundColor: '#2a2d2f',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
    textAlign: 'center',
  },
  successResult: {
    backgroundColor: 'rgba(0, 255, 166, 0.1)',
    padding: 10,
    borderRadius: 8,
  },
  errorResult: {
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    padding: 10,
    borderRadius: 8,
  },
  resultLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#00ff99',
    marginBottom: 5,
  },
  resultData: {
    fontSize: 14,
    color: '#fff',
    backgroundColor: '#333',
    padding: 8,
    borderRadius: 4,
    fontFamily: 'monospace',
    marginBottom: 10,
  },
  errorText: {
    fontSize: 14,
    color: '#ff6b6b',
    textAlign: 'center',
  },
  authButtonContainer: {
    marginTop: 30,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  authTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 15,
  },
  authButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

export default App;