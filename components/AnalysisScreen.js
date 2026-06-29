import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Header from "./common/Header";
import BottomNav from "./common/BottomNav";
import { BASE_URL } from "../api/api";

const { width } = Dimensions.get("window");

const AnalysisScreen = () => {
  const [purchases, setPurchases] = useState([]);
  const [itemsByPurchase, setItemsByPurchase] = useState({});
  const [budget, setBudget] = useState(0);

  const [filter, setFilter] = useState("month"); 
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [loading, setLoading] = useState(false);

  const parseDate = (str) => {
    if (!str) return null;
    return new Date(str);
  };

  const withinRange = (date, start, end) => {
    if (!date) return false;
    if (start && date < start) return false;
    if (end && date > end) return false;
    return true;
  };

  const getFilteredPurchases = () => {
    const now = new Date();
    let start = null;
    let end = now;

    if (filter === "week") {
      start = new Date();
      start.setDate(now.getDate() - 7);
    } else if (filter === "month") {
      start = new Date();
      start.setDate(now.getDate() - 30);
    } else if (filter === "custom") {
      if (customStart) {
        start = new Date(customStart + "T00:00:00");
      }
      if (customEnd) {
        end = new Date(customEnd + "T23:59:59");
      }
    } else if (filter === "all") {
      return purchases;
    }

    return purchases.filter((p) => {
      const d = parseDate(p.purchased_at);
      return withinRange(d, start, end);
    });
  };

  const formatSAR = (n) => `${n.toFixed(2)} SAR`;

  const loadData = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("access_token");
      if (!token) {
        Alert.alert("Not Logged In", "Please log in again.");
        setLoading(false);
        return;
      }

      const meRes = await fetch(`${BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        const b = typeof meData.budget === "number" ? meData.budget : 0;
        setBudget(b);
      }

      const pRes = await fetch(`${BASE_URL}/purchases`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!pRes.ok) {
        setLoading(false);
        Alert.alert("Error", "Could not load purchases.");
        return;
      }

      const pData = await pRes.json();
      const normalized = (pData || []).map((p) => ({
        id: p.id,
        total_price: parseFloat(p.total_price || 0),
        purchased_at: p.purchased_at,
      }));
      setPurchases(normalized);

      const itemsMap = {};
      for (const p of normalized) {
        try {
          const dRes = await fetch(`${BASE_URL}/purchases/${p.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (dRes.ok) {
            const dData = await dRes.json();
            const items = (dData.items || []).map((it) => ({
              id: it.id,
              name: it.name || "Unknown Item",
              barcode: it.barcode,
              quantity: parseInt(it.quantity || 0),
              price_each: parseFloat(it.price_each || 0),
              line_total: parseFloat(it.line_total || 0),
            }));
            itemsMap[p.id] = items;
          }
        } catch (e) {
          console.log("Detail fetch error:", e);
        }
      }
      setItemsByPurchase(itemsMap);
      setLoading(false);
    } catch (e) {
      console.log("loadData error:", e);
      setLoading(false);
      Alert.alert("Error", "Could not connect to backend.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const computeBudgetStats = () => {
    if (!purchases || purchases.length === 0) {
      return {
        currentTotal: 0,
        prevTotal: 0,
        currentExceeded: 0,
        prevExceeded: 0,
      };
    }

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const prevDate = new Date(now);
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = prevDate.getMonth();
    const prevYear = prevDate.getFullYear();

    let currentTotal = 0;
    let prevTotal = 0;
    let currentExceeded = 0;
    let prevExceeded = 0;

    purchases.forEach((p) => {
      const d = parseDate(p.purchased_at);
      if (!d) return;
      const m = d.getMonth();
      const y = d.getFullYear();
      const total = p.total_price || 0;

      if (y === currentYear && m === currentMonth) {
        currentTotal += total;
        if (budget > 0 && total > budget) currentExceeded += 1;
      } else if (y === prevYear && m === prevMonth) {
        prevTotal += total;
        if (budget > 0 && total > budget) prevExceeded += 1;
      }
    });

    return { currentTotal, prevTotal, currentExceeded, prevExceeded };
  };

  const {
    currentTotal,
    prevTotal,
    currentExceeded,
    prevExceeded,
  } = computeBudgetStats();

  const buildTrendData = () => {
    const filtered = getFilteredPurchases();
    if (!filtered.length) return [];

    const buckets = {};
    filtered.forEach((p) => {
      const d = parseDate(p.purchased_at);
      if (!d) return;
      const key = d.toISOString().slice(0, 10); 
      buckets[key] = (buckets[key] || 0) + (p.total_price || 0);
    });

    return Object.entries(buckets)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .map(([date, total]) => ({
        date,
        total,
      }));
  };

  const trendData = buildTrendData();
  const maxTrendTotal = trendData.reduce(
    (max, t) => (t.total > max ? t.total : max),
    0
  );

  const buildItemStats = () => {
    const filtered = getFilteredPurchases();
    const stats = {};

    filtered.forEach((p) => {
      const items = itemsByPurchase[p.id] || [];
      items.forEach((it) => {
        const key = it.name || it.barcode;
        if (!stats[key]) {
          stats[key] = {
            name: it.name || "Unknown Item",
            times: 0,
            total: 0,
          };
        }
        stats[key].times += it.quantity || 0; 
        stats[key].total += it.line_total || 0;
      });
    });

    return Object.values(stats)
      .sort((a, b) => b.times - a.times)
      .slice(0, 5); 
  };

  const itemStats = buildItemStats();

  const handleApplyCustom = () => {
    if (!customStart || !customEnd) {
      Alert.alert("Custom Range", "Please enter both start and end dates.");
      return;
    }
    setFilter("custom");
  };

  const renderFilterButton = (label, value) => {
    const active = filter === value;
    return (
      <TouchableOpacity
        key={value}
        style={[styles.filterButton, active && styles.filterButtonActive]}
        onPress={() => setFilter(value)}
      >
        <Text
          style={[
            styles.filterButtonText,
            active && styles.filterButtonTextActive,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  const filteredPurchases = getFilteredPurchases();
  const totalFiltered = filteredPurchases.reduce(
    (sum, p) => sum + (p.total_price || 0),
    0
  );
  const avgPerPurchase =
    filteredPurchases.length > 0 ? totalFiltered / filteredPurchases.length : 0;

  return (
    <View style={styles.container}>
      <Header />

      <Text style={styles.title}>Analysis</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 90 }}
      >
        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Summary ({filter.toUpperCase()})</Text>
          {loading && (
            <Text style={styles.mutedText}>Loading data...</Text>
          )}
          {!loading && (
            <>
              <Text style={styles.summaryLine}>
                Total Spent:{" "}
                <Text style={styles.summaryValue}>
                  {formatSAR(totalFiltered)}
                </Text>
              </Text>
              <Text style={styles.summaryLine}>
                Purchases:{" "}
                <Text style={styles.summaryValue}>
                  {filteredPurchases.length}
                </Text>
              </Text>
              <Text style={styles.summaryLine}>
                Avg per Purchase:{" "}
                <Text style={styles.summaryValue}>
                  {formatSAR(avgPerPurchase || 0)}
                </Text>
              </Text>
            </>
          )}
        </View>

        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Budget Overview (Calendar Months)</Text>
          <Text style={styles.summaryLine}>
            Budget:{" "}
            <Text style={styles.summaryValue}>
              {budget > 0 ? formatSAR(budget) : "Not set"}
            </Text>
          </Text>
          <Text style={styles.summaryLine}>
            This Month Spent:{" "}
            <Text style={styles.summaryValue}>
              {formatSAR(currentTotal)}
            </Text>
          </Text>
          <Text style={styles.summaryLine}>
            Exceeded This Month:{" "}
            <Text
              style={[
                styles.summaryValue,
                currentExceeded > 0 && styles.warningText,
              ]}
            >
              {currentExceeded} time{currentExceeded === 1 ? "" : "s"}
            </Text>
          </Text>
          <Text style={styles.summaryLine}>
            Exceeded Last Month:{" "}
            <Text style={styles.summaryValue}>
              {prevExceeded} time{prevExceeded === 1 ? "" : "s"}
            </Text>
          </Text>
          <Text style={styles.mutedTextSmall}>
            Counted when a single purchase total is greater than your budget.
          </Text>
        </View>

        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Filters</Text>
          <View style={styles.filterRow}>
            {renderFilterButton("Week", "week")}
            {renderFilterButton("Month", "month")}
            {renderFilterButton("All Time", "all")}
            {renderFilterButton("Custom", "custom")}
          </View>

          {filter === "custom" && (
            <View style={styles.customRow}>
              <TextInput
                style={styles.customInput}
                placeholder="Start (YYYY-MM-DD)"
                value={customStart}
                onChangeText={setCustomStart}
              />
              <TextInput
                style={styles.customInput}
                placeholder="End (YYYY-MM-DD)"
                value={customEnd}
                onChangeText={setCustomEnd}
              />
              <TouchableOpacity
                style={styles.customApplyButton}
                onPress={handleApplyCustom}
              >
                <Text style={styles.customApplyText}>Apply</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Spending Trend</Text>
          {trendData.length === 0 ? (
            <Text style={styles.mutedText}>
              No purchases in this range yet.
            </Text>
          ) : (
            trendData.map((t) => {
              const ratio =
                maxTrendTotal > 0 ? t.total / maxTrendTotal : 0;
              const barWidth = Math.max(
                20,
                ratio * (width * 0.55)
              );
              return (
                <View key={t.date} style={styles.trendRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trendLabel}>{t.date}</Text>
                    <Text style={styles.trendAmount}>
                      {formatSAR(t.total)}
                    </Text>
                  </View>
                  <View style={styles.trendBarBackground}>
                    <View
                      style={[
                        styles.trendBarFill,
                        { width: barWidth },
                      ]}
                    />
                  </View>
                </View>
              );
            })
          )}
        </View>

      
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Most Purchased Items</Text>
          {itemStats.length === 0 ? (
            <Text style={styles.mutedText}>
              No item data in this range yet.
            </Text>
          ) : (
            itemStats.map((it) => (
              <View key={it.name} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{it.name}</Text>
                  <Text style={styles.itemSub}>
                    {it.times} item
                    {it.times === 1 ? "" : "s"} —{" "}
                    {formatSAR(it.total)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomNav />
    </View>
  );
};

const PRIMARY = "#2F5D53";
const ACCENT = "#BDD7D2";
const LIGHT = "#E8F2F0";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingBottom: 70 },
  scroll: { paddingHorizontal: 20 },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginHorizontal: 20,
    marginTop: 25,
    marginBottom: 10,
    color: "#333",
  },
  card: {
    backgroundColor: LIGHT,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: PRIMARY,
    marginBottom: 8,
  },
  summaryLine: {
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
  },
  summaryValue: {
    fontWeight: "bold",
    color: PRIMARY,
  },
  warningText: {
    color: "#D9534F",
  },
  mutedText: {
    fontSize: 13,
    color: "#666",
    marginTop: 4,
  },
  mutedTextSmall: {
    fontSize: 11,
    color: "#777",
    marginTop: 8,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 8,
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: "#fff",
    marginRight: 8,
    marginBottom: 8,
  },
  filterButtonActive: {
    backgroundColor: PRIMARY,
  },
  filterButtonText: {
    fontSize: 13,
    color: PRIMARY,
    fontWeight: "600",
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  customRow: {
    marginTop: 10,
  },
  customInput: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    fontSize: 13,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  customApplyButton: {
    alignSelf: "flex-start",
    backgroundColor: PRIMARY,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  customApplyText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 13,
  },
  trendRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  trendLabel: {
    fontSize: 13,
    color: "#333",
  },
  trendAmount: {
    fontSize: 12,
    color: "#777",
  },
  trendBarBackground: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#fff",
    overflow: "hidden",
    marginLeft: 10,
    justifyContent: "center",
  },
  trendBarFill: {
    height: 12,
    borderRadius: 6,
    backgroundColor: PRIMARY,
  },
  itemRow: {
    paddingVertical: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: "#d0d0d0",
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  itemSub: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
  },
});

export default AnalysisScreen;
