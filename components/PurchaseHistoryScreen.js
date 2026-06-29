import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../components/common/Header';
import BottomNav from '../components/common/BottomNav';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { BASE_URL } from "../api/api";

const PurchaseHistoryScreen = () => {
  const [history, setHistory] = useState([]);
  const [filteredHistory, setFilteredHistory] = useState([]);

  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const navigation = useNavigation();

  // Load purchase history
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const token = await AsyncStorage.getItem("access_token");
        if (!token) return;

        const res = await fetch(`${BASE_URL}/purchases`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setHistory(data);
          setFilteredHistory(data);
        }
      } catch (err) {
        console.log("History error:", err);
      }
    };
    loadHistory();
  }, []);

  useEffect(() => {
    const filtered = history.filter(item => {
      const itemDate = new Date(item.purchased_at);

      const inDateRange =
        (!startDate || itemDate >= startDate) &&
        (!endDate || itemDate <= endDate);

      const price = parseFloat(item.total_price);

      const inPriceRange =
        (minPrice === '' || price >= parseFloat(minPrice)) &&
        (maxPrice === '' || price <= parseFloat(maxPrice));

      return inDateRange && inPriceRange;
    });

    setFilteredHistory(filtered);
  }, [history, startDate, endDate, minPrice, maxPrice]);

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const clearFilters = () => {
    setStartDate(null);
    setEndDate(null);
    setMinPrice('');
    setMaxPrice('');
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate("PurchaseDetail", { id: item.id })}
    >
      <View style={styles.cardInner}>
        <Text style={styles.cardText}>
          <Text style={styles.bold}>Date:</Text> {formatDate(item.purchased_at)}
        </Text>
        <Text style={styles.cardText}>
          <Text style={styles.bold}>Total:</Text> {item.total_price} SAR
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#888" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Header />

      <View style={styles.content}>
        <Text style={styles.title}>Purchase History</Text>

        <View style={styles.filterContainer}>
          
          <View style={styles.dateFilter}>
            <Text style={styles.filterLabel}>Start Date:</Text>
            <DateTimePicker
              value={startDate || new Date()}
              mode="date"
              display="compact"
              onChange={(event, date) => {
                if (date) setStartDate(date);
              }}
              style={{ width: 140 }}
            />
          </View>

          <View style={styles.dateFilter}>
            <Text style={styles.filterLabel}>End Date:</Text>
            <DateTimePicker
              value={endDate || new Date()}
              mode="date"
              display="compact"
              onChange={(event, date) => {
                if (date) setEndDate(date);
              }}
              style={{ width: 140 }}
            />
          </View>
        </View>


        <View style={styles.priceFilter}>
          <View style={styles.priceInput}>
            <Text style={styles.filterLabel}>Min Price:</Text>
            <TextInput
              style={styles.input}
              value={minPrice}
              onChangeText={setMinPrice}
              placeholder="0"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.priceInput}>
            <Text style={styles.filterLabel}>Max Price:</Text>
            <TextInput
              style={styles.input}
              value={maxPrice}
              onChangeText={setMaxPrice}
              placeholder="No limit"
              keyboardType="numeric"
            />
          </View>
        </View>

        <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
          <Text style={styles.clearText}>Clear Filters</Text>
        </TouchableOpacity>

        <FlatList
          data={filteredHistory}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 120 }}
        />
      </View>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingBottom: 60,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2F5D53",
    marginBottom: 15,
  },
  filterContainer: {
    flexDirection: "row",
    marginBottom: 15,
  },
  dateFilter: {
    flex: 1,
    marginHorizontal: 18,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#2F5D53",
    marginBottom: 4,
  },
  priceFilter: {
    flexDirection: "row",
    marginBottom: 10,
  },
  priceInput: {
    flex: 1,
    marginHorizontal: 23,
  },
  input: {
    backgroundColor: "#E0E0E0",
    paddingHorizontal: 12,
    height: 37,
    borderRadius: 50,
    textAlign: "center",
    fontSize: 14,
  },
  clearButton: {
    backgroundColor: "#2F5D53",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 15,
  },
  clearText: {
    color: "#fff",
    fontWeight: "bold",
  },
  card: {
    backgroundColor: "#F5F5F5",
    padding: 15,
    borderRadius: 20,
    marginVertical: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 3,
  },
  cardInner: { flex: 1 },
  cardText: {
    fontSize: 14,
    color: "#444",
    marginBottom: 2,
  },
  bold: {
    fontWeight: "bold",
  },
});

export default PurchaseHistoryScreen;
