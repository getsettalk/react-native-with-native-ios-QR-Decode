import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  FlatList,
} from 'react-native';
import { launchCamera, launchImageLibrary, MediaType } from 'react-native-image-picker';
import { NativeModules, Platform } from 'react-native';

const { QRKitModule } = NativeModules;

const App = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [currentImagePath, setCurrentImagePath] = useState(null); // Track actual file path
  const [currentBase64, setCurrentBase64] = useState(null); // Track base64 for testing

  const testData = {
    base64: null, // Will be set when image is selected
    qrData: 'Hello, this is a test QR code data! https://example.com',
    size: 256,
  };

  const showAlert = (title, message) => {
    Alert.alert(title, message);
  };

  const handleImagePicker = (callback) => {
    const options = {
    
      maxHeight: 1024,
      maxWidth: 1024,
      quality: 1,
      includeBase64: true, // Important: Include base64 data
    };

    launchImageLibrary(options, (response) => {
      if (response.didCancel) {
        console.log('User cancelled image picker');
      } else if (response.errorCode) {
        console.log('ImagePicker Error: ', response.errorMessage);
        showAlert('Error', response.errorMessage);
      } else if (response.assets && response.assets[0]) {
        const { uri, base64, fileName } = response.assets[0];
        console.log('Image picked:', { uri, hasBase64: !!base64, fileName });
        
        setImageUri(uri);
        setCurrentImagePath(uri); // Store the file path
        setCurrentBase64(base64); // Store base64 for testing
        
        // Update test data
        testData.base64 = base64;
        
        callback(uri, base64);
      }
    });
  };

  const handleCameraLaunch = (callback) => {
    const options = {
    
      maxHeight: 1024,
      maxWidth: 1024,
      quality: 1,
      includeBase64: true, // Important: Include base64 data
    };

    launchCamera(options, (response) => {
      if (response.didCancel) {
        console.log('User cancelled camera');
      } else if (response.errorCode) {
        console.log('Camera Error: ', response.errorMessage);
        showAlert('Error', response.errorMessage);
      } else if (response.assets && response.assets[0]) {
        const { uri, base64, fileName } = response.assets[0];
        console.log('Photo captured:', { uri, hasBase64: !!base64, fileName });
        
        setImageUri(uri);
        setCurrentImagePath(uri); // Store the file path
        setCurrentBase64(base64); // Store base64 for testing
        
        // Update test data
        testData.base64 = base64;
        
        callback(uri, base64);
      }
    });
  };

  const testDecodeBase64 = async () => {
    if (!currentBase64) {
      showAlert('Error', 'Please select an image first to get base64 data');
      return;
    }

    setLoading(true);
    try {
      console.log('Testing decodeBase64 with base64 data (length:', currentBase64.length, ')');
      const result = await QRKitModule.decodeBase64(currentBase64);
      console.log('decodeBase64 result:', result);
      setResult({ ...result, method: 'decodeBase64' });
    } catch (error) {
      console.error('decodeBase64 error:', error);
      setResult({ 
        success: false, 
        message: error.message || 'Unknown error', 
        method: 'decodeBase64' 
      });
    } finally {
      setLoading(false);
    }
  };

  const testDecodeQRFromImage = async (path, base64) => {
    if (!path) {
      showAlert('Error', 'No image path provided');
      return;
    }

    setLoading(true);
    try {
      console.log('Testing decodeQR with path:', path);
      console.log('Image size:', base64 ? `${(base64.length / 1024).toFixed(1)} KB` : 'N/A');
      const result = await QRKitModule.decodeQR(path);
      console.log('decodeQR result:', result);
      setResult({ ...result, method: 'decodeQR', imagePath: path });
    } catch (error) {
      console.error('decodeQR error:', error);
      setResult({ 
        success: false, 
        message: error.message || 'Unknown error', 
        method: 'decodeQR' 
      });
    } finally {
      setLoading(false);
    }
  };

  const testDecodeMultiple = async (path) => {
    if (!currentImagePath) {
      showAlert('Error', 'Please select an image first');
      return;
    }

    setLoading(true);
    try {
      console.log('Testing decodeMultiple with path:', currentImagePath);
      console.log('Image size:', currentBase64 ? `${(currentBase64.length / 1024).toFixed(1)} KB` : 'N/A');
      const result = await QRKitModule.decodeMultiple(currentImagePath); // Use file path, not base64
      console.log('decodeMultiple result:', result);
      setResult({ ...result, method: 'decodeMultiple', imagePath: currentImagePath });
    } catch (error) {
      console.error('decodeMultiple error:', error);
      setResult({ 
        success: false, 
        message: error.message || 'Unknown error', 
        method: 'decodeMultiple' 
      });
    } finally {
      setLoading(false);
    }
  };

  const testGenerateQRCode = async () => {
    if (!testData.qrData) {
      showAlert('Error', 'No QR data to generate');
      return;
    }

    setLoading(true);
    try {
      console.log('Testing generateQRCode with data:', testData.qrData);
      const result = await QRKitModule.generateQRCode(testData.qrData, testData.size);
      console.log('generateQRCode result:', result);
      setResult({ ...result, method: 'generateQRCode' });
      
      // If successful, display the generated QR code
      if (result.success && result.base64) {
        const generatedUri = `data:image/png;base64,${result.base64}`;
        setImageUri(generatedUri);
      }
    } catch (error) {
      console.error('generateQRCode error:', error);
      setResult({ 
        success: false, 
        message: error.message || 'Unknown error', 
        method: 'generateQRCode' 
      });
    } finally {
      setLoading(false);
    }
  };

  const renderResult = () => {
    if (!result) return null;

    return (
      <View style={styles.resultContainer}>
        <Text style={styles.resultTitle}>Result - {result.method}</Text>
        
        {result.success ? (
          <View style={styles.successContainer}>
            <Text style={styles.successText}>✅ Success!</Text>
            
            {result.method === 'decodeBase64' && result.data && (
              <View style={styles.dataContainer}>
                <Text style={styles.label}>Data:</Text>
                <Text style={styles.data}>{result.data}</Text>
              </View>
            )}

            {result.method === 'decodeQR' && (
              <View style={styles.dataContainer}>
                <Text style={styles.label}>Data:</Text>
                <Text style={styles.data}>{result.data}</Text>
                
                {result.format && (
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Format:</Text>
                    <Text style={styles.detail}>{result.format}</Text>
                  </View>
                )}

                {result.points && result.points.length > 0 && (
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Points:</Text>
                    <Text style={styles.detail}>{result.points.join(', ')}</Text>
                  </View>
                )}
              </View>
            )}

            {result.method === 'decodeMultiple' && result.results && (
              <View style={styles.dataContainer}>
                <Text style={styles.label}>Found {result.results.length} codes:</Text>
                <FlatList
                  data={result.results}
                  keyExtractor={(item, index) => `code-${index}`}
                  renderItem={({ item, index }) => (
                    <View style={styles.multipleResult}>
                      <Text style={styles.index}>#{index + 1}:</Text>
                      <Text style={styles.data}>{item.data}</Text>
                      {item.format && <Text style={styles.detail}>({item.format})</Text>}
                    </View>
                  )}
                  style={styles.multipleList}
                />
              </View>
            )}

            {result.method === 'generateQRCode' && result.base64 && (
              <View style={styles.dataContainer}>
                <Text style={styles.label}>QR Code Generated Successfully!</Text>
                <Text style={styles.detail}>Size: {testData.size}px</Text>
                <Text style={styles.detail}>Data: {testData.qrData}</Text>
              </View>
            )}

            {result.message && (
              <View style={styles.detailRow}>
                <Text style={styles.label}>Message:</Text>
                <Text style={styles.detail}>{result.message}</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>❌ Failed</Text>
            <Text style={styles.errorMessage}>{result.message || 'Unknown error'}</Text>
            {result.errorType && (
              <Text style={styles.errorType}>Error Type: {result.errorType}</Text>
            )}
            {result.details && (
              <Text style={styles.errorDetail}>Details: {result.details}</Text>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderImage = () => {
    if (!imageUri) return null;

    return (
      <View style={styles.imageContainer}>
        <Text style={styles.sectionTitle}>Selected/Generated Image:</Text>
        {currentImagePath && (
          <Text style={styles.imageInfo}>Path: {currentImagePath.substring(0, 50)}...</Text>
        )}
        {currentBase64 && (
          <Text style={styles.imageInfo}>Base64: {(currentBase64.length / 1024).toFixed(1)} KB</Text>
        )}
        <Image source={{ uri: imageUri }} style={styles.previewImage} />
      </View>
    );
  };

  const clearResult = () => {
    setResult(null);
    // Keep the image for continued testing
  };

  const clearImage = () => {
    setImageUri(null);
    setCurrentImagePath(null);
    setCurrentBase64(null);
    testData.base64 = null;
    clearResult();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.header}>
          <Text style={styles.title}>QRKit Native Module Test</Text>
          <Text style={styles.subtitle}>
            Platform: {Platform.OS} | Module: QRKitModule
          </Text>
          {currentImagePath && (
            <Text style={styles.subtitle}>Image loaded: {currentImagePath ? 'Yes' : 'No'}</Text>
          )}
        </View>

        {renderImage()}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => handleImagePicker(testDecodeQRFromImage)}
            disabled={loading}
          >
            <Text style={styles.buttonText}>📷 Pick Image from Gallery</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => handleCameraLaunch(testDecodeQRFromImage)}
            disabled={loading}
          >
            <Text style={styles.buttonText}>📸 Take Photo with Camera</Text>
          </TouchableOpacity>

          {currentImagePath && (
            <>
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={testDecodeBase64}
                disabled={loading}
              >
                <Text style={styles.buttonText}>🔍 Test Base64 Decode (Current Image)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={testDecodeMultiple}
                disabled={loading}
              >
                <Text style={styles.buttonText}>🔍 Decode Multiple Codes (Current Image)</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={[styles.button, styles.successButton]}
            onPress={testGenerateQRCode}
            disabled={loading}
          >
            <Text style={styles.buttonText}>🎨 Generate QR Code</Text>
          </TouchableOpacity>

          {imageUri && (
            <TouchableOpacity style={styles.clearButton} onPress={clearImage}>
              <Text style={styles.clearButtonText}>🗑️ Clear Image</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.testDataContainer}>
          <Text style={styles.sectionTitle}>Test Data Configuration:</Text>
          <View style={styles.inputRow}>
            <Text style={styles.label}>QR Data:</Text>
            <Text style={styles.inputValue}>"{testData.qrData}"</Text>
          </View>
          <View style={styles.inputRow}>
            <Text style={styles.label}>Size:</Text>
            <Text style={styles.inputValue}>{testData.size}px</Text>
          </View>
          <View style={styles.inputRow}>
            <Text style={styles.label}>Current Image:</Text>
            <Text style={styles.inputValue}>
              {currentImagePath ? 'Loaded' : 'None'}
            </Text>
          </View>
        </View>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0000ff" />
            <Text style={styles.loadingText}>Processing...</Text>
          </View>
        )}

        {renderResult()}

        {result && (
          <TouchableOpacity style={styles.clearButton} onPress={clearResult}>
            <Text style={styles.clearButtonText}>🔄 Clear Result</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  buttonContainer: {
    padding: 20,
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#007AFF',
  },
  secondaryButton: {
    backgroundColor: '#34C759',
  },
  successButton: {
    backgroundColor: '#FF9500',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  imageContainer: {
    padding: 20,
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  imageInfo: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
    fontStyle: 'italic',
  },
  previewImage: {
    width: 250,
    height: 250,
    borderRadius: 8,
    alignSelf: 'center',
    marginTop: 10,
  },
  resultContainer: {
    backgroundColor: '#fff',
    margin: 20,
    padding: 20,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  successContainer: {
    backgroundColor: '#d4edda',
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#28a745',
  },
  successText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#155724',
    marginBottom: 10,
  },
  errorContainer: {
    backgroundColor: '#f8d7da',
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#dc3545',
  },
  errorText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#721c24',
    marginBottom: 10,
  },
  errorMessage: {
    color: '#721c24',
    fontSize: 14,
    marginBottom: 5,
  },
  errorType: {
    color: '#856404',
    fontSize: 12,
    fontStyle: 'italic',
  },
  errorDetail: {
    color: '#856404',
    fontSize: 12,
    marginTop: 5,
  },
  dataContainer: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  data: {
    fontSize: 16,
    color: '#007AFF',
    fontFamily: 'monospaced',
    padding: 10,
    backgroundColor: '#f8f9fa',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  detail: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    textAlign: 'right',
  },
  multipleResult: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    padding: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 4,
  },
  index: {
    fontWeight: 'bold',
    color: '#007AFF',
    marginRight: 10,
    minWidth: 30,
  },
  multipleList: {
    marginTop: 10,
  },
  testDataContainer: {
    backgroundColor: '#fff',
    padding: 20,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inputValue: {
    fontSize: 14,
    color: '#007AFF',
    fontStyle: 'italic',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  clearButton: {
    backgroundColor: '#6c757d',
    padding: 15,
    margin: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default App;