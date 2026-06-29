import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
} from 'react-native';
import Header from './common/Header';
import BottomNav from './common/BottomNav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Swipeable } from 'react-native-gesture-handler';
import { useNavigation } from '@react-navigation/native';
import { BASE_URL } from "../api/api";
import groceryData from "../assets/grocerylist.json";

const STORAGE_KEY = 'shoppingList';
const HISTORY_KEY = 'shoppingListHistory';

const allergyKeyMap = {
  milk: "Milk",
  eggs: "Eggs",
  fish: "Fish",
  shellfish: "Shellfish",
  "tree nuts": "Tree nuts",
  peanuts: "Peanuts",
  wheat: "Wheat",
  soybeans: "Soybeans",
  sesame: "Sesame",
  mustard: "Mustard"
};

const ShoppingListScreen = () => {
  const navigation = useNavigation();

  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [items, setItems] = useState([]);
  const [showError, setShowError] = useState(false);
  const [userAllergies, setUserAllergies] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedBarcode, setSelectedBarcode] = useState(null);
  const [allergyWarning, setAllergyWarning] = useState('');

  async function fetchAllergies() {
    try {
      const token = await AsyncStorage.getItem("access_token");
      if (!token) return;
      const res = await fetch(`${BASE_URL}/allergies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUserAllergies(data.map((a) => a.name.toLowerCase()));
      }
    } catch (e) {
      console.log("fetchAllergies error:", e);
    }
  }

  async function fetchShoppingList() {
    try {
      const token = await AsyncStorage.getItem("access_token");

      const res = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();

        setItems(
          data.map((i) => {
            const lower = i.item_name.toLowerCase();

            const match = groceryData.find(
              (p) => p.Item.toLowerCase() === lower
            );

            let matched = null;
            if (match) {
              userAllergies.forEach((a) => {
                const jsonKey = allergyKeyMap[a];
                if (jsonKey && match[jsonKey] === "TRUE") {
                  matched = a;
                }
              });
            }

            return {
              name: i.item_name,
              quantity: i.quantity.toString(),
              allergen: matched,
            };
          })
        );
      }
    } catch (e) {
      console.log("fetchShoppingList error:", e);
    }
  }

  async function addShoppingItem(item_name, quantity) {
    try {
      const token = await AsyncStorage.getItem("access_token");
      await fetch(`${BASE_URL}/shopping-list`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ item_name, quantity }),
      });
    } catch (e) {
      console.log("addShoppingItem error:", e);
    }
  }

  async function updateExistingShoppingItem(item_name, quantity) {
    try {
      const token = await AsyncStorage.getItem("access_token");

      const res = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) return;

      const backendList = await res.json();
      const backendItem = backendList.find(i => i.item_name === item_name);

      if (backendItem) {
        await fetch(`${BASE_URL}/shopping-list/${backendItem.id}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ quantity }),
        });
      }
    } catch (e) {
      console.log("updateExistingShoppingItem error:", e);
    }
  }

  async function deleteShoppingItem(name) {
    try {
      const token = await AsyncStorage.getItem("access_token");
      const res = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json();
        const item = list.find((i) => i.item_name === name);
        if (item) {
          await fetch(`${BASE_URL}/shopping-list/${item.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }
    } catch (e) {
      console.log("deleteShoppingItem error:", e);
    }
  }

  async function clearShoppingList() {
    try {
      const token = await AsyncStorage.getItem("access_token");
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
    } catch (e) {
      console.log("clearShoppingList error:", e);
    }
  }

  useEffect(() => {
    fetchAllergies();
  }, []);

  useEffect(() => {
    if (userAllergies.length >= 0) fetchShoppingList();
  }, [userAllergies]);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);


  function checkJsonAllergy(itemText) {
    const lower = itemText.toLowerCase();

    const row = groceryData.find(p => p.Item.toLowerCase() === lower);
    if (!row) return "";

    let warning = "";
    userAllergies.forEach(a => {
      const key = allergyKeyMap[a];
      if (key && row[key] === "TRUE") {
        warning = `⚠️ This item contains ${a}`;
      }
    });

    return warning;
  }

  const handleAddItem = async () => {
    if (!itemName || !quantity) {
      setShowError(true);
      return;
    }

    const existingIndex = items.findIndex((item) => item.name === itemName);
    const matchedWarning = checkJsonAllergy(itemName);
    const matchedAllergen = matchedWarning ? matchedWarning.replace("⚠️ This item contains ", "") : null;

    if (existingIndex !== -1) {
      Alert.alert(
        'Item already exists',
        'Do you want to update the quantity?',
        [
          {
            text: 'Update',
            onPress: async () => {
              const updated = [...items];
              updated[existingIndex].quantity = quantity;
              updated[existingIndex].allergen = matchedAllergen;
              setItems(updated);
              resetForm();
              await updateExistingShoppingItem(itemName, quantity);
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    const newItem = {
      name: itemName,
      quantity,
      allergen: matchedAllergen,
      barcode: selectedBarcode || null,
    };

    setItems([...items, newItem]);
    await addShoppingItem(itemName, quantity);
    resetForm();
  };

  const resetForm = () => {
    setItemName('');
    setQuantity('');
    setAllergyWarning('');
    setShowError(false);
  };

  const handleDelete = async (index) => {
    const itemToDelete = items[index];
    Alert.alert(
      'Delete Item?',
      'Are you sure you want to delete this item from your shopping list?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = [...items];
            updated.splice(index, 1);
            setItems(updated);
            await deleteShoppingItem(itemToDelete.name);
          },
        },
      ]
    );
  };

  const emptyList = async () => {
    Alert.alert(
      'Empty Shopping List?',
      'Are you sure you want to delete all current items?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Empty',
          style: 'destructive',
          onPress: async () => {
            setItems([]);
            AsyncStorage.removeItem(STORAGE_KEY);
            await clearShoppingList();
          },
        },
      ]
    );
  };


  const handleSaveList = async () => {
    if (isSaving) return;
    if (items.length === 0) {
      Alert.alert('Nothing to Save', 'Your shopping list is empty.');
      return;
    }

    setIsSaving(true);
    try {
      const token = await AsyncStorage.getItem("access_token");
      if (!token) {
        Alert.alert("Error", "You must be logged in to sync with backend.");
        setIsSaving(false);
        return;
      }

      const res = await fetch(`${BASE_URL}/shopping-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const existingItems = await res.json();

      for (const item of items) {
        const exists = existingItems.find(
          (ei) => ei.item_name === item.name && ei.quantity === parseInt(item.quantity)
        );
        if (!exists) {
          await fetch(`${BASE_URL}/shopping-list`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              item_name: item.name,
              quantity: item.quantity,
            }),
          });
        }
      }

      Alert.alert("Success", "Shopping list saved!");
    } catch (error) {
      console.error("Sync error:", error);
      Alert.alert("Error", "Could not sync shopping list");
    }
    setIsSaving(false);
  };


  const renderItem = ({ item, index }) => (
    <Swipeable
      renderRightActions={() => (
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDelete(index)}
        >
          <Text style={styles.deleteText}>Delete</Text>
        </TouchableOpacity>
      )}
    >
      <View style={styles.listItem}>
        <View style={styles.itemRow}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemQty}>{item.quantity}</Text>
        </View>
        {item.allergen && (
          <Text style={styles.allergenText}>⚠️ Contains: {item.allergen}</Text>
        )}
      </View>
    </Swipeable>
  );

  return (
    <View style={styles.container}>
      <Header />

      <Text style={styles.title}>Shopping List</Text>

      <View style={styles.historyLinkContainer}>
        <TouchableOpacity onPress={() => navigation.navigate("ShoppingListHistory")}>
          <Text style={styles.historyLinkText}>Shopping List History →</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.form}>

        <TextInput
          placeholder="Item name"
          style={styles.input}
          value={itemName}
          onChangeText={(text) => {
            setItemName(text);

            if (text.length > 0) {
              const filtered = groceryData.filter((p) => {
                const itemName = String(p?.Item || "").trim();
                return itemName.toLowerCase().includes(text.toLowerCase());
              });

              setSuggestions(filtered.slice(0, 6));
            } else {
              setSuggestions([]);
            }

            setAllergyWarning(checkJsonAllergy(text));

            if (text && quantity) setShowError(false);
          }}
        />

        {suggestions.length > 0 && (
          <View style={styles.suggestionsBox}>
            {suggestions.map((s, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.suggestionItem}
                onPress={() => {
                  setItemName(s.Item);
                  setSelectedBarcode(s.Barcode);
                  setSuggestions([]);

                  // allergy from JSON row
                  let warning = "";
                  userAllergies.forEach((a) => {
                    const key = allergyKeyMap[a];
                    if (key && s[key] === "TRUE") {
                      warning = `⚠️ This item contains ${a}`;
                    }
                  });

                  setAllergyWarning(warning);
                }}
              >
                <Text style={styles.suggestionText}>{s.Item}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {allergyWarning ? (
          <Text style={styles.allergyWarningText}>{allergyWarning}</Text>
        ) : null}

        <TextInput
          placeholder="Quantity"
          style={styles.input}
          value={quantity}
          onChangeText={(text) => {
            setQuantity(text);
            if (itemName && text) setShowError(false);
          }}
          keyboardType="numeric"
        />

        {showError && (
          <Text style={styles.errorText}>Item name and quantity required</Text>
        )}

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.addButton} onPress={handleAddItem}>
            <Text style={styles.addButtonText}>Add Item</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSaveList}
            disabled={isSaving}
          >
            <Text style={styles.saveButtonText}>
              {isSaving ? "Saving..." : "Save List"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.clearButton} onPress={emptyList}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.listArea}>
        <FlatList
          data={items}
          keyExtractor={(item, index) => `${item.name}-${index}`}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          style={styles.scrollArea}
        />
      </View>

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
    marginBottom: 5,
    marginHorizontal: 20,
    color: '#2F5D53',
  },
  historyLinkContainer: {
    alignItems: 'flex-end',
    marginRight: 20,
    marginBottom: 10,
  },
  historyLinkText: {
    color: '#2F5D53',
    fontSize: 14,
    fontWeight: 'bold',
  },
  form: { paddingHorizontal: 20 },
  input: {
    borderColor: '#2F5D53',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    color: '#333',
  },
  errorText: { color: 'red', fontSize: 13, marginBottom: 10, marginLeft: 4 },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  addButton: {
    backgroundColor: '#2F5D53',
    borderRadius: 25,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  saveButton: {
    backgroundColor: '#BDD7D2',
    borderRadius: 25,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  clearButton: {
    backgroundColor: '#FF4D4D',
    borderRadius: 25,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  addButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold'},
  saveButtonText: { color: '#2F5D53', fontSize: 16, fontWeight: 'bold' },
  clearButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  listArea: {
    flex: 1,
    borderRadius: 20,
    marginHorizontal: 20,
    marginTop: 20,
    padding: 1,
  },
  listContainer: { paddingBottom: 20 },
  listItem: {
    backgroundColor: '#BDD7D2',
    padding: 20,
    marginBottom: 12,
    borderRadius: 12,
  },suggestionsBox: {
    backgroundColor: "#fff",
    borderColor: "#2F5D53",
    borderWidth: 1,
    borderTopWidth: 0,
    borderRadius: 10,
    maxHeight: 160,
    overflow: "hidden",
    marginTop: -10,
    marginBottom: 10,
    zIndex: 10,
  },
  
  suggestionItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  
  suggestionText: {
    fontSize: 16,
    color: "#2F5D53",
  },  
  itemRow: { flexDirection: 'row', justifyContent: 'space-between' },
  itemName: { fontSize: 18, color: '#2F5D53', fontWeight: '600' },
  itemQty: { fontSize: 18, color: '#2F5D53', fontWeight: '600' },
  allergenText: { fontSize: 13, color: 'red', marginTop: 4 },
  deleteButton: {
    backgroundColor: '#ff4d4d',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
  },
  deleteText: { color: '#fff', fontWeight: 'bold' },
});

export default ShoppingListScreen;
