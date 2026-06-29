import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from "react-native";
import Header from "./common/Header";
import BottomNav from "./common/BottomNav";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../api/api";

const ShoppingListHistory = () => {
  const [history, setHistory] = useState([]);
  const [userAllergies, setUserAllergies] = useState([]);

  async function fetchAllergies() {
    try {
      const token = await AsyncStorage.getItem("access_token");
      if (!token) return;

      const res = await fetch(`${BASE_URL}/allergies`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        const names = data.map((a) => a.name.toLowerCase());
        setUserAllergies(names);
      }
    } catch (e) {
      console.log("fetchAllergies error:", e);
    }
  }

  async function fetchShoppingList() {
    try {
      const token = await AsyncStorage.getItem("access_token");
      if (!token) return;

      const res = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();

        const processed = data.map((item) => {
          const nameLower = item.item_name.toLowerCase();
          const matched = userAllergies.find((a) => nameLower.includes(a));
          return {
            ...item,
            allergen: matched ? matched : null,
          };
        });

        setHistory([{ id: Date.now(), items: processed }]);
      } else {
        Alert.alert("Error", "Failed to load shopping list history.");
      }
    } catch (e) {
      console.log("fetchShoppingList error:", e);
    }
  }

  const clearAllHistory = () => {
    Alert.alert(
      'Clear All History',
      'Are you sure you want to delete all shopping list items? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem("access_token");
              if (!token) return;

              const res = await fetch(`${BASE_URL}/shopping-list`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (res.ok) {
                const list = await res.json();
                for (const item of list) {
                  await fetch(`${BASE_URL}/shopping-list/${item.id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                  });
                }
              }
              setHistory([]);
              Alert.alert('Success', 'All history has been cleared.');
            } catch (error) {
              console.error('Error clearing history:', error);
              Alert.alert('Error', 'Could not clear history.');
            }
          },
        },
      ]
    );
  };

  const deleteItem = async (itemId) => {
    Alert.alert(
      'Delete Item',
      'Are you sure you want to delete this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem("access_token");
              if (!token) return;

              await fetch(`${BASE_URL}/shopping-list/${itemId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });

              setHistory((prevHistory) =>
                prevHistory.map((entry) => ({
                  ...entry,
                  items: entry.items.filter((item) => item.id !== itemId),
                }))
              );
              Alert.alert('Success', 'Item deleted.');
            } catch (error) {
              console.error('Error deleting item:', error);
              Alert.alert('Error', 'Could not delete item.');
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    (async () => {
      await fetchAllergies();
      await fetchShoppingList();
    })();
  }, []);

  return (
    <View style={styles.container}>
      <Header />
      <Text style={styles.title}>Shopping List History</Text>

      {history.length > 0 && history[0].items.length > 0 && (
        <TouchableOpacity style={styles.clearAllButton} onPress={clearAllHistory}>
          <Text style={styles.clearAllButtonText}>Clear All History</Text>
        </TouchableOpacity>
      )}

      <ScrollView style={styles.scrollContainer}>
        {history.length === 0 || history[0].items.length === 0 ? (
          <Text style={styles.emptyText}>No shopping history found.</Text>
        ) : (
          history.map((entry) => (
            <View key={entry.id} style={styles.historyItem}>
              <View style={styles.historyHeader}>
                <Text style={styles.timestamp}>
                  {new Date(entry.id).toLocaleString("en-GB")}
                </Text>
                <Text style={styles.total}>
                  {entry.items.length} items
                </Text>
              </View>

              <View style={styles.detailsContainer}>
                {entry.items.map((item, idx) => (
                  <View key={idx} style={styles.detailRow}>
                    <View style={styles.itemLeft}>
                      <Text style={styles.itemName}>{item.item_name}</Text>
                      {item.allergen && (
                        <Text style={styles.allergenText}>
                          ⚠️ Contains: {item.allergen}
                        </Text>
                      )}
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemQty}>x{item.quantity}</Text>
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => deleteItem(item.id)}
                      >
                        <Text style={styles.deleteButtonText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingBottom: 70 },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 30,
    marginBottom: 20,
    marginHorizontal: 20,
    color: "#2F5D53",
  },
  clearAllButton: {
    backgroundColor: '#FF4D4D',
    marginHorizontal: 20,
    marginBottom: 10,
    paddingVertical: 10,
    borderRadius: 25,
    alignItems: 'center',
  },
  clearAllButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  scrollContainer: { marginHorizontal: 20 },
  historyItem: {
    backgroundColor: "#E8F2F0",
    borderRadius: 15,
    marginBottom: 15,
    overflow: "hidden",
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#BDD7D2",
    padding: 15,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
  },
  timestamp: { color: "#2F5D53", fontWeight: "bold" },
  total: { color: "#2F5D53", fontWeight: "bold" },
  detailsContainer: {
    padding: 15,
    borderTopWidth: 1,
    borderColor: "#ccc",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  itemLeft: { flex: 1 },
  itemRight: { flexDirection: 'row', alignItems: 'center' },
  itemName: { color: "#333", fontWeight: "500" },
  itemQty: { color: "#2F5D53", fontWeight: "600", marginRight: 10 },
  allergenText: { fontSize: 13, color: "red", marginTop: 2 },
  deleteButton: {
    backgroundColor: '#FF4D4D',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 15,
  },
  deleteButtonText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  emptyText: {
    textAlign: "center",
    color: "#888",
    marginTop: 30,
    fontSize: 16,
  },
});

export default ShoppingListHistory;
