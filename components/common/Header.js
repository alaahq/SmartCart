// components/common/Header.js
import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const Header = () => {
  const navigation = useNavigation();

  return (
    <LinearGradient colors={['#2D5F53', '#4C8578']} style={styles.header}>
      <TouchableOpacity
        style={styles.headerContent}
        onPress={() => navigation.navigate('Dashboard')}
        >
        <LinearGradient
          colors={['rgba(169, 199, 195, 100)', 'rgba(79, 103, 112, -20)']}
          style={styles.logoCircle}
        >
          
          <Image
            source={require('../../assets/logo/cartnobg.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </LinearGradient>

        <View>
          <Text style={styles.headerTitle}>SmartCart</Text>
          <Text style={styles.headerSubtitle}>SHOP SMARTER NOT HARDER</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
        <Ionicons name="person-circle-outline" size={32} color="white" />
      </TouchableOpacity>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoCircle: {
    width: 55,
    height: 55,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  logo: {
    width: 45,
    height: 45,
  },
  headerTitle: {
    fontSize: 20,
    color: '#FFB636',
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#fff',
    letterSpacing: 1,
  },
});

export default Header;
