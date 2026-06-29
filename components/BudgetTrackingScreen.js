import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import Header from './common/Header';
import BottomNav from './common/BottomNav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from "../api/api";

const BUDGET_KEY = "userBudgetHistory";

const BudgetTrackingScreen = () => {
  const [budget, setBudget] = useState('');
  const [history, setHistory] = useState([]);

  async function fetchBudget() {
    try {
      const token = await AsyncStorage.getItem("access_token");
      const res = await fetch(`${BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const currentBudget = data.budget?.toString() || "0";
        setBudget(currentBudget);
      }
    } catch (e) {
      console.log("fetchBudget error:", e);
    }
  }

  async function updateBudget(newBudget) {
    try {
      const token = await AsyncStorage.getItem("access_token");
      const res = await fetch(`${BASE_URL}/me/budget`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ budget: parseFloat(newBudget) }),
      });
      if (res.ok) {
        Alert.alert("Success", "Budget updated successfully!");
        saveBudgetToHistory(newBudget);
      } else {
        Alert.alert("Error", "Failed to update budget.");
      }
    } catch (e) {
      console.log("updateBudget error:", e);
      Alert.alert("Error", "Could not connect to backend.");
    }
  }

  const saveBudgetToHistory = async (amount) => {
    const timestamp = new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const newEntry = { id: Date.now(), amount, timestamp };
    const updated = [newEntry, ...history];
    setHistory(updated);
    await AsyncStorage.setItem(BUDGET_KEY, JSON.stringify(updated));
  };

  const loadHistory = async () => {
    const stored = await AsyncStorage.getItem(BUDGET_KEY);
    if (stored) setHistory(JSON.parse(stored));
  };

  useEffect(() => {
    fetchBudget();
    loadHistory();
  }, []);

  return (
    <View style={styles.container}>
      <Header />

      <Text style={styles.title}>Budget Tracking</Text>

      <View style={styles.inputContainer}>
        <TextInput
          placeholder="Enter your budget (SAR)"
          keyboardType="numeric"
          style={styles.input}
          value={budget}
          onChangeText={setBudget}
        />
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => updateBudget(budget)}
        >
          <Text style={styles.saveButtonText}>Save Budget</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.historyTitle}>Budget History</Text>

      <ScrollView style={styles.historyContainer}>
        {history.length === 0 ? (
          <Text style={styles.emptyText}>No previous budgets saved.</Text>
        ) : (
          history.map((entry) => (
            <View key={entry.id} style={styles.historyItem}>
              <Text style={styles.historyText}>
                {entry.timestamp} — {parseFloat(entry.amount).toFixed(2)} SAR
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingBottom: 70 },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 30,
    marginBottom: 20,
    marginHorizontal: 20,
    color: '#2F5D53',
  },
  inputContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  input: {
    borderColor: '#2F5D53',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    color: '#333',
  },
  saveButton: {
    backgroundColor: '#2F5D53',
    borderRadius: 25,
    paddingVertical: 12,
    paddingHorizontal: 30,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginHorizontal: 20,
    marginBottom: 10,
    color: '#2F5D53',
  },
  historyContainer: {
    marginHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#E8F2F0',
    padding: 10,
  },
  historyItem: {
    paddingVertical: 10,
    borderBottomColor: '#ccc',
    borderBottomWidth: 1,
  },
  historyText: {
    color: '#333',
    fontSize: 15,
  },
  emptyText: {
    textAlign: 'center',
    color: '#888',
    marginTop: 10,
  },
});

export default BudgetTrackingScreen;
