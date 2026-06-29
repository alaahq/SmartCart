import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import Checkbox from 'expo-checkbox';
import { useNavigation } from '@react-navigation/native';
import { BASE_URL } from "../api/api";
import AsyncStorage from '@react-native-async-storage/async-storage';

const SignupScreen = () => {
  const navigation = useNavigation();
  const [agree, setAgree] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const validateEmail = (email) => {
    const regex = /\S+@\S+\.\S+/;
    return regex.test(email);
  };

  const handleSignup = async () => {
    console.log("SIGNUP BUTTON PRESSED");
    if (username.length > 20) {
      Alert.alert('Username too long', 'Username cannot exceed 20 characters.');
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    if (!password) {
      Alert.alert('Empty Password', 'Please enter a password.');
      return;
    }

    if (!agree) {
      Alert.alert('Agreement Required', 'You must agree to the terms.');
      return;
    }

    try {
      console.log("sending signup request to", `${BASE_URL}/auth/register`);
      const response = await fetch(`${BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: username,
          email: email,
          password: password,
        }),
      });

      console.log("response status:", response.status);
      const data = await response.json();
      console.log("response body:", data);

      if (response.ok) {
        // Auto-login the user
        const loginRes = await fetch(`${BASE_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      
        const loginData = await loginRes.json();
        if (loginRes.ok) {
          await AsyncStorage.setItem("access_token", loginData.access_token);

          navigation.replace("Dashboard");

        }
      }
      else {
        Alert.alert("Error", data.message || "Signup failed.");
      }
    } catch (err) {
      console.error("Network or fetch error:", err);
      Alert.alert("Network Error", "Could not connect to backend.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#2D5F53', '#4C8578']} style={styles.header}>
        <View style={{ alignSelf: 'flex-end', alignItems: 'flex-end' }}>
          <Text style={styles.title}>Let's</Text>
          <Text style={styles.titleBold}>Create{'\n'}Your{'\n'}Account</Text>
        </View>
      </LinearGradient>

      <View style={styles.form}>
        <View style={styles.inputContainer}>
          <Feather name="user" size={18} color="#2F5D53" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor="#777"
            value={username}
            onChangeText={setUsername}
            maxLength={20}
          />
        </View>

        <View style={styles.inputContainer}>
          <Feather name="mail" size={18} color="#2F5D53" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Email Address"
            placeholderTextColor="#777"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={styles.inputContainer}>
          <Feather name="lock" size={18} color="#2F5D53" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#777"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <View style={styles.checkboxRow}>
          <Checkbox
            value={agree}
            onValueChange={setAgree}
            color={agree ? '#2F5D53' : undefined}
          />
          <Text style={styles.checkboxText}>
            I agree to the <Text style={{ fontWeight: 'bold' }}>Terms & Privacy</Text>
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, !agree && { opacity: 0.5 }]}
          onPress={handleSignup}
          disabled={!agree}
        >
          <Text style={styles.buttonText}>Sign Up</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchText}>Already have an account? </Text>
        <Text
          style={styles.switchLink}
          onPress={() => navigation.navigate('Login')}
        >
          Log In
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    height: 240,
    width: '100%',
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    paddingHorizontal: 40,
    justifyContent: 'flex-end',
    paddingBottom: 20,
    alignItems: 'flex-start',
    overflow: 'hidden',
  },
  title: {
    fontSize: 28,
    color: '#fff',
  },
  titleBold: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
    lineHeight: 36,
    textAlign: 'right',
    alignSelf: 'stretch',
  },
  form: {
    padding: 30,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: '#2F5D53',
    borderWidth: 1,
    borderRadius: 50,
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  icon: {
    marginRight: 10,
  },
  input: {  
    flex: 1,
    height: 50,
    fontSize: 16,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 25,
  },
  checkboxText: {
    marginLeft: 8,
    fontSize: 14,
  },
  button: {
    backgroundColor: '#2F5D53',
    borderRadius: 50,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 15,
  },
  switchText: {
    fontSize: 14,
    color: '#333',
  },
  switchLink: {
    fontSize: 14,
    color: '#2F5D53',
    fontWeight: 'bold',
  },
});

export default SignupScreen;
