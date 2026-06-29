import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Header from '../components/common/Header';
import BottomNav from '../components/common/BottomNav';
import { BASE_URL } from "../api/api";

const { width } = Dimensions.get('window');

const DashboardScreen = () => {
  const navigation = useNavigation();

  const testConnection = async () => {
    try {
      const res = await fetch(`${BASE_URL}/test-db`);
      if (res.ok) {
        const data = await res.json();
        Alert.alert('✅ Connection Successful', `Connected to: ${data.connected_to}`);
      } else {
        Alert.alert('⚠️ Connection Failed', 'Could not reach backend.');
      }
    } catch (err) {
      Alert.alert('❌ Error', 'Could not connect. Check Wi-Fi and backend IP.');
      console.error(err);
    }
  };

  return (
    <View style={styles.container}>
      <Header />

      <Text style={styles.sectionTitle}>Dashboard</Text>

      {/* Test Connection Button 
      <TouchableOpacity style={styles.testButton} onPress={testConnection}>
        <Text style={styles.testText}>Test Connection</Text>
      </TouchableOpacity> */}

      <View style={styles.centeredButtons}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('ShoppingList')}
        >
          <Feather name="shopping-cart" size={28} color="#2F5D53" />
          <Text style={styles.cardText}>Shopping{'\n'}List</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('BudgetTracking')}
        >
          <Feather name="credit-card" size={28} color="#2F5D53" />
          <Text style={styles.cardText}>Budget{'\n'}Tracking</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('PurchaseHistory')}
        >
          <Feather name="clipboard" size={28} color="#2F5D53" />
          <Text style={styles.cardText}>Purchase{'\n'}History</Text>
        </TouchableOpacity>
      </View>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingBottom: 70 },

  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginHorizontal: 25,
    marginTop: 25,
    color: '#333',
  },

  testButton: {
    alignSelf: 'center',
    backgroundColor: '#2F5D53',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 10,
    marginTop: 15,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 5,
  },
  testText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  centeredButtons: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
  },

  card: {
    backgroundColor: '#BDD7D2',
    width: width * 0.8,
    marginVertical: 20,
    borderRadius: 25,
    padding: 30,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 8,
  },

  cardText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2F5D53',
    marginLeft: 15,
    lineHeight: 22,
  },
});

export default DashboardScreen;
