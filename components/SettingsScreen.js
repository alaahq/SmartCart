import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import Header from '../components/common/Header';
import BottomNav from '../components/common/BottomNav';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from "../api/api";

const SettingsScreen = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleConfirm = async () => {
    try {
      const oldEmail = await AsyncStorage.getItem('userEmail');
      const oldPassword = await AsyncStorage.getItem('userPassword');
      const oldUsername = await AsyncStorage.getItem('username');
  
      await AsyncStorage.setItem('userEmail', email.trim() !== '' ? email : oldEmail || '');
      await AsyncStorage.setItem('userPassword', password.trim() !== '' ? password : oldPassword || '');
      await AsyncStorage.setItem('username', username.trim() !== '' ? username : oldUsername || '');
  
      Alert.alert('Success', 'Account updated!');
    } catch (error) {
      console.log('Error saving user info:', error);
    }
  };
  
  

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be reversed!',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          Alert.alert('Deleted', 'Your account has been deleted.');
        }},
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Header />

      <ScrollView style={styles.scrollArea} contentContainerStyle={{ paddingBottom: 160 }}>
        <Text style={styles.pageTitle}>Settings</Text>

        <Text style={styles.sectionTitle}>Edit Profile</Text>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Name"
            placeholderTextColor="#777"
            value={username}
            onChangeText={setUsername}
          />
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#777"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#777"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Ionicons
              name={showPassword ? 'eye' : 'eye-off'}
              size={20}
              color="#777"
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.confirmButton} onPress={handleConfirm}>
          <Text style={styles.confirmText}>Confirm</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Terms & Services</Text>

        <View style={styles.termsContainer}>
          <Text style={styles.termsText}>
            By using this app, you agree to our terms and privacy policy.
            Your data will be handled securely. We do not share your personal information.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Delete Account</Text>

        <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
          <Text style={styles.deleteButtonText}>Delete My Account</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  scrollArea: { paddingHorizontal: 20 },
  pageTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 25,
    marginBottom: 20,
    color: '#2F5D53',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
    color: '#2F5D53',
  },
  inputContainer: {
    position: 'relative',
    marginBottom: 20,
  },
  input: {
    backgroundColor: '#eee',
    borderRadius: 10,
    paddingHorizontal: 15,
    height: 50,
    fontSize: 16,
  },
  eyeIcon: {
    position: 'absolute',
    right: 15,
    top: 15,
  },
  confirmButton: {
    backgroundColor: '#BDD7D2',
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 8,
    marginTop: 10,
  },
  confirmText: {
    color: '#2F5D53',
    fontWeight: 'bold',
    fontSize: 16,
  },
  termsContainer: {
    backgroundColor: '#eee',
    borderRadius: 10,
    padding: 15,
    marginTop: 10,
  },
  termsText: {
    fontSize: 14,
    color: '#555',
  },
  deleteButton: {
    backgroundColor: '#FF4D4D',
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 20,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 8,
  },
  deleteButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default SettingsScreen;
