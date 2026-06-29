import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../api/api";

const LoginScreen = () => {
  const navigation = useNavigation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const validateEmail = (email) => {
    const regex = /\S+@\S+\.\S+/;
    return regex.test(email);
  };

  const handleLogin = async () => {
    if (!validateEmail(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    if (!password.trim()) {
      Alert.alert('Missing Password', 'Please enter your password.');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        await AsyncStorage.setItem("access_token", data.access_token);
        await AsyncStorage.setItem("refresh_token", data.refresh_token);

        Alert.alert("Login Successful", `Welcome back, ${data.user.name}!`);
        console.log("🔑 Token saved:", await AsyncStorage.getItem("access_token"));

        navigation.replace('Dashboard');
      } else {
        Alert.alert("Login Failed", data.message || "Invalid credentials.");
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Network Error", "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#2D5F53', '#4C8578']} style={styles.header}>
        <View style={{ alignSelf: 'flex-end', alignItems: 'flex-end' }}>
          <Text style={styles.title}>Hi</Text>
          <Text style={styles.titleBold}>Welcome{'\n'}Back!</Text>
        </View>
      </LinearGradient>

      <View style={styles.form}>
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

        <TouchableOpacity
          style={styles.button}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Login</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchText}>Don’t have an account? </Text>
        <Text
          style={styles.switchLink}
          onPress={() => navigation.navigate('Signup')}
        >
          Sign Up
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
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
  title: { fontSize: 28, color: '#fff' },
  titleBold: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
    lineHeight: 36,
    textAlign: 'right',
    alignSelf: 'stretch',
  },
  form: { padding: 30, marginTop: 30 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: '#2F5D53',
    borderWidth: 1,
    borderRadius: 50,
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, height: 50, fontSize: 16 },
  button: {
    backgroundColor: '#2F5D53',
    borderRadius: 50,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 30,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  switchRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 15 },
  switchText: { fontSize: 14, color: '#333' },
  switchLink: { fontSize: 14, color: '#2F5D53', fontWeight: 'bold' },
});

export default LoginScreen;
