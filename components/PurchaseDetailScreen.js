import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import Header from '../components/common/Header';
import BottomNav from '../components/common/BottomNav';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from "../api/api";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PurchaseDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { id } = route.params;

  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDetail = async () => {
      try {
        const token = await AsyncStorage.getItem("access_token");
        if (!token) return;

        const res = await fetch(`${BASE_URL}/purchases/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await res.json();
        setPurchase(data);
      } catch (err) {
        console.log("Detail fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadDetail();
  }, [id]);

  if (loading || !purchase) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#2F5D53" />
      </View>
    );
  }

  const renderItem = ({ item }) => (
    <View style={styles.itemRow}>
      <Text style={styles.itemText}>{item.name}</Text>
      <Text style={styles.qtyText}>{item.quantity}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Header />

      <View style={styles.pageContent}>
        <Text style={styles.title}>Purchase Details</Text>

        <View style={styles.detailCard}>
          <Text style={styles.label}>
            <Text style={styles.bold}>Date: </Text>
            {new Date(purchase.purchased_at).toLocaleString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </Text>

          <Text style={styles.label}>
            <Text style={styles.bold}>Total: </Text>
            {purchase.total_price} SAR
          </Text>

          <Text style={styles.label}>
            <Text style={styles.bold}>Items: </Text>
            {purchase.items.length}
          </Text>

          <FlatList
            data={purchase.items}
            renderItem={renderItem}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.itemList}
          />
        </View>

        <TouchableOpacity
          style={styles.backRow}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={18} color="#2F5D53" />
          <Text style={styles.backText}>Back to purchase history</Text>
        </TouchableOpacity>
      </View>

      <BottomNav />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingBottom: 70 },
  pageContent: { paddingHorizontal: 20 },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2F5D53',
    marginTop: 10,
    marginBottom: 15,
  },
  detailCard: {
    backgroundColor: '#F4F4F4',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    color: '#333',
    marginBottom: 4,
  },
  bold: { fontWeight: 'bold' },
  itemList: { marginTop: 15 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderColor: '#ccc',
  },
  itemText: { fontSize: 15, color: '#333' },
  qtyText: { fontSize: 15, color: '#333' },
  backRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  backText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2F5D53',
  },
});

export default PurchaseDetailScreen;
