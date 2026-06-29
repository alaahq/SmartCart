import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { BASE_URL } from "../api/api";

const WelcomeScreen = () => {
  const navigation = useNavigation();

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={['#2D5F53', '#4C8578']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.container}>
        <LinearGradient
          colors={['rgba(169, 199, 195, 100)', 'rgba(79, 103, 112, -20)']}
          style={styles.logoGradient}
        >
          <Image
            source={require('../assets/logo/cartnobg.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </LinearGradient>

        <Text style={styles.title}>SmartCart</Text>
        <Text style={styles.subtitle}>SHOP SMARTER NOT HARDER</Text>

        <View style={styles.card}>
          <TouchableOpacity
            style={styles.button}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.buttonText}>Login</Text>
          </TouchableOpacity>

          <Text style={styles.orText}>or</Text>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('Signup')}
          >
            <Text style={styles.secondaryButtonText}>Create an account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-start',
      paddingTop: 190,
      paddingBottom: 40,
    },
    logoGradient: {
      width: 180,
      height: 180,
      borderRadius: 90,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      marginBottom: 30,
    },
    logoImage: {
      width: 200,
      height: 200,
    },
    title: {
      fontSize: 32,
      color: '#FFB636',
      marginBottom: 10,
      fontWeight: 'bold',
      fontFamily: 'Montserrat-Bold',
    },
    subtitle: {
      fontSize: 14,
      color: '#fff',
      letterSpacing: 1,
      marginBottom: 20,
      fontFamily: 'Montserrat-Regular',
    },
    card: {
      backgroundColor: '#fff',
      width: '100%',
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingVertical: 90,
      paddingHorizontal: 50,
      alignItems: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowOffset: { width: 0, height: -2 },
      shadowRadius: 12,
      marginTop: 50,
    },
    button: {
      backgroundColor: '#2F5D53',
      paddingVertical: 14,
      paddingHorizontal: 50,
      borderRadius: 25,
      width: '100%',
      marginBottom: 20,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 10,
      elevation: 8,
      alignItems: 'center',
    },
    buttonText: {
      color: '#fff',
      fontSize: 16,
      fontFamily: 'Montserrat-Bold',
    },
    orText: {
      color: '#888',
      marginVertical: 10,
      fontSize: 14,
      fontFamily: 'Montserrat-Regular',
    },
    secondaryButton: {
      backgroundColor: '#BDD7D2',
      paddingVertical: 14,
      paddingHorizontal: 50,
      borderRadius: 25,
      width: '100%',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 10,
      elevation: 8,
    },
    secondaryButtonText: {
      color: '#1e1e1e',
      fontSize: 16,
      fontFamily: 'Montserrat-Bold',
    },
  });
  
  export default WelcomeScreen;