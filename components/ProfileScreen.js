import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DropDownPicker from 'react-native-dropdown-picker';
import Header from '../components/common/Header';
import BottomNav from '../components/common/BottomNav';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { BASE_URL } from "../api/api";

const ProfileOverviewScreen = () => {
  const navigation = useNavigation();

  const [userEmail, setUserEmail] = useState('Not available');
  const [userPassword, setUserPassword] = useState('');
  const [userUsername, setUserUsername] = useState('Not available');
  const [showPassword, setShowPassword] = useState(false);

  const [allergyOpen, setAllergyOpen] = useState(false);
  const [allergyValues, setAllergyValues] = useState([]);
  const [allergyItems, setAllergyItems] = useState([
    { label: 'Milk', value: 'milk' }, 
    { label: 'Eggs', value: 'eggs' },
    { label: 'Fish', value: 'fish' },
    { label: 'Shellfish', value: 'shellfish' },
    { label: 'Tree nuts', value: 'tree nuts' },
    { label: 'Peanuts', value: 'peanuts' },
    { label: 'Wheat (Gluten)', value: 'wheat' },
    { label: 'Soybeans', value: 'soybeans' },
    { label: 'Sesame', value: 'sesame' },
    { label: 'Mustard', value: 'mustard' },
  ]);

  const [lastBudget, setLastBudget] = useState('Not available');
  const [lastShoppingListCount, setLastShoppingListCount] = useState('Not available');
  const [lastPurchase, setLastPurchase] = useState('Not available');
  const [isSaving, setIsSaving] = useState(false);  // Added for debouncing

  const isFocused = useIsFocused();

  useEffect(() => {
    if (isFocused) {
      loadUserDetails();
      loadRecentActivity();
      loadAllergiesFromBackend();
    }
  }, [isFocused]);

  const loadUserDetails = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return;

      const res = await fetch(`${BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUserEmail(data.email || 'Not available');
        setUserUsername(data.name || 'Not available');
        setLastBudget(`${parseFloat(data.budget || 0).toFixed(2)} SAR`);
      }
    } catch (error) {
      console.error('Error loading user details:', error);
    }
  };

  const loadAllergiesFromBackend = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return;
  
      const res = await fetch(`${BASE_URL}/allergies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Normalize to lowercase for consistency with dropdown values
        const userAllergies = data.map((a) => a.name.toLowerCase());
        setAllergyValues(userAllergies);
      } else {
        console.log("loadAllergiesFromBackend failed:", res.status);
        Alert.alert('Error', 'Failed to load allergies. Please try again.');
      }
    } catch (error) {
      console.error('Error loading allergies:', error);
      Alert.alert('Error', 'Could not load allergies.');
    }
  };
  
  const saveAllergiesToBackend = async () => {
    if (isSaving) return;  // Prevent multiple saves
    setIsSaving(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) {
        Alert.alert('Error', 'Please log in again.');
        setIsSaving(false);
        return;
      }
  
      const selected = allergyValues;
  
      const res = await fetch(`${BASE_URL}/allergies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const backendAllergies = res.ok ? await res.json() : [];
      const existing = backendAllergies.map(a => ({
        id: a.id,
        name: a.name.toLowerCase(),
      }));
  
      const toAdd = selected.filter(v => !existing.some(e => e.name === v));
      const toRemove = existing.filter(e => !selected.includes(e.name));
  
      console.log("🟩 To add:", toAdd, "🟥 To remove:", toRemove);

      for (const name of toAdd) {
        const addRes = await fetch(`${BASE_URL}/allergies`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name }),
        });
        console.log(`Added '${name}' → ${addRes.status}`);
      }
  
      for (const item of toRemove) {
        const delRes = await fetch(`${BASE_URL}/allergies/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        console.log(`Removed '${item.name}' → ${delRes.status}`);
      }
  
      await loadAllergiesFromBackend(); 
      Alert.alert('✅ Saved', 'Your allergies have been updated successfully.');
    } catch (error) {
      console.error('saveAllergiesToBackend error:', error);
      Alert.alert('Error', 'Could not save allergies.');
    }
    setIsSaving(false);
  };

  const loadRecentActivity = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) return;

      const resList = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resList.ok) {
        const list = await resList.json();
        if (list.length > 0) setLastShoppingListCount(`${list.length} items`);
        else setLastShoppingListCount('No items');
      }

      const resPurch = await fetch(`${BASE_URL}/purchases`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resPurch.ok) {
        const purchases = await resPurch.json();
        if (purchases.length > 0) {
          const latest = purchases[0];
          setLastPurchase(`${parseFloat(latest.total_price).toFixed(2)} SAR`);
        } else setLastPurchase('No purchases yet');
      }
    } catch (error) {
      console.error('Error loading recent activity:', error);
    }
  };
  
  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.clear();
              navigation.replace('Login');
            } catch (error) {
              console.error('Logout error:', error);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Header />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Account Details</Text>
        <View style={styles.card}>
          <Text style={styles.detailText}>Username: {userUsername}</Text>
          <Text style={styles.detailText}>Email: {userEmail}</Text>
          <View style={styles.passwordRow}>
            <Text style={styles.detailText}>Password: ••••••••</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Allergy Information</Text>
        <DropDownPicker
          multiple
          mode="BADGE"
          min={0}
          max={10}
          open={allergyOpen}
          value={allergyValues}
          items={allergyItems}
          setOpen={setAllergyOpen}
          setValue={setAllergyValues}
          setItems={setAllergyItems}
          placeholder="Select your allergies"
          style={styles.dropdown}
          dropDownContainerStyle={styles.dropdownBox}
          listMode="SCROLLVIEW"
          maxHeight={200}
          showTickIcon
          searchable={true}
        />

        {/* Manual Save Button */}
        <TouchableOpacity
          style={styles.analysisButton}
          onPress={saveAllergiesToBackend}  // Removed setTimeout
          disabled={isSaving}
        >
          <Text style={styles.analysisButtonText}>
            {isSaving ? 'Saving...' : 'Save Allergies'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <View style={styles.card}>
          <Text style={styles.detailText}>Last Saved Budget: {lastBudget}</Text>
          <Text style={styles.detailText}>Last Shopping List: {lastShoppingListCount}</Text>
          <Text style={styles.detailText}>Last Purchase: {lastPurchase}</Text>
        </View>

        <TouchableOpacity
          style={styles.analysisButton}
          onPress={() => navigation.navigate('Analysis')}
        >
          <Text style={styles.analysisButtonText}>View Analysis →</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingBottom: 70 },
  content: { padding: 20, paddingBottom: 100 },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2F5D53',
    marginBottom: 10,
    marginTop: 20,
  },
  card: {
    backgroundColor: '#BDD7D2',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 6,
  },
  detailText: { fontSize: 16, color: '#333', marginBottom: 6 },
  analysisButton: {
    marginTop: 20,
    alignSelf: 'center',
    backgroundColor: '#2F5D53',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 8,
  },
  analysisButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 10,
  },
  dropdown: {
    borderColor: '#2F5D53',
    borderRadius: 10,
    marginBottom: 20,
    backgroundColor: '#fff',
  },
  dropdownBox: { 
    borderColor: '#2F5D53',
    borderRadius: 10,
    marginBottom: 20,
    backgroundColor: '#fff',
  },
  passwordRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginTop: 6,
  },
  logoutButton: {
    backgroundColor: '#FF4D4D',
    marginTop: 30,
    paddingVertical: 13,
    borderRadius: 25,
    alignItems: 'center',
    marginHorizontal: 70,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 8,
  },
  logoutButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});

export default ProfileOverviewScreen;
