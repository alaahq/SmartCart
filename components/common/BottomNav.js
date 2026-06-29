import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Easing,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../../api/api";


const BottomNav = () => {
  const navigation = useNavigation();
  const [visible, setVisible] = useState(false);
  const [slideAnim] = useState(new Animated.Value(0));
  const [pairCode, setPairCode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expires, setExpires] = useState(null);

  const fetchPairingCode = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("access_token");
      if (!token) {
        Alert.alert("Not logged in", "Please log in before pairing.");
        setLoading(false);
        return;
      }

      const res = await fetch(`${BASE_URL}/device/pair/code`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Failed to get pairing code");
      }

      const data = await res.json();
      setPairCode(data.code);
      setExpires(data.expires_at_utc);
    } catch (err) {
      console.error("Pairing error:", err);
      Alert.alert("Error", "Could not generate pairing code.");
    } finally {
      setLoading(false);
    }
  };

  const openModal = async () => {
    setVisible(true);
    Animated.timing(slideAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
    await fetchPairingCode();
  };

  const closeModal = () => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 250,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => setVisible(false));
  };

  return (
    <>
      <LinearGradient colors={["#2D5F53", "#4C8578"]} style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Dashboard")}
        >
          <Ionicons name="home" size={24} color="#fff" />
          <Text style={styles.navText}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.pairButton} onPress={openModal}>
          <Ionicons name="link-outline" size={30} color="#2F5D53" />
          <Text style={styles.pairText}>Pair</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Settings")}
        >
          <Ionicons name="settings" size={24} color="#fff" />
          <Text style={styles.navText}>Settings</Text>
        </TouchableOpacity>
      </LinearGradient>

      <Modal transparent visible={visible} animationType="none">
        <View style={styles.overlay}>
          <Animated.View
            style={[
              styles.slideUp,
              {
                transform: [
                  {
                    translateY: slideAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [400, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.title}>Pair Your SmartCart</Text>

            {loading ? (
              <ActivityIndicator size="large" color="#2F5D53" />
            ) : pairCode ? (
              <>
                <View style={styles.codeContainer}>
                  <Text style={styles.code}>{pairCode}</Text>
                </View>
                <Text style={styles.hint}>
                  Scan this code on the SmartCart to link your account.
                </Text>
                {expires && (
                  <Text style={styles.expiry}>
                    Expires at: {new Date(expires).toLocaleTimeString()}
                  </Text>
                )}
              </>
            ) : (
              <Text style={styles.hint}>Generating pairing code...</Text>
            )}

            <TouchableOpacity style={styles.closeButton} onPress={closeModal}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  bottomNav: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    paddingVertical: 14,
    paddingHorizontal: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  navButton: {
    alignItems: "center",
  },
  navText: {
    color: "#fff",
    fontSize: 12,
    marginTop: 3,
  },
  pairButton: {
    backgroundColor: "#BDD7D2",
    borderRadius: 60,
    padding: 20,
    marginBottom: 25,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
  pairText: {
    color: "#2F5D53",
    fontWeight: "bold",
    fontSize: 12,
    marginTop: 4,
  },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  slideUp: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 25,
    alignItems: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#2F5D53",
  },
  codeContainer: {
    backgroundColor: "#E8F2F0",
    borderRadius: 15,
    paddingVertical: 25,
    paddingHorizontal: 50,
  },
  code: {
    fontSize: 40,
    fontWeight: "bold",
    letterSpacing: 4,
    color: "#2F5D53",
  },
  hint: {
    color: "#777",
    fontSize: 14,
    marginTop: 12,
    textAlign: "center",
  },
  expiry: {
    color: "#999",
    fontSize: 12,
    marginTop: 4,
  },
  closeButton: {
    marginTop: 25,
    backgroundColor: "#2F5D53",
    paddingVertical: 10,
    paddingHorizontal: 40,
    borderRadius: 10,
  },
  closeText: {
    color: "#fff",
    fontWeight: "bold",
  },
});

export default BottomNav;
