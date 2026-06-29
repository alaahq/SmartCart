import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import WelcomeScreen from '../components/WelcomeScreen';
import LoginScreen from '../components/LoginScreen';
import SignupScreen from '../components/SignupScreen';
import DashboardScreen from '../components/DashboardScreen';
import ShoppingListScreen from '../components/ShoppingListScreen';
import ShoppingListHistoryScreen from '../components/ShoppingListHistoryScreen';
import BudgetTrackingScreen from '../components/BudgetTrackingScreen';
import PurchaseHistoryScreen from '../components/PurchaseHistoryScreen';
import PurchaseDetailScreen from '../components/PurchaseDetailScreen';
import ProfileScreen from '../components/ProfileScreen';
import SettingsScreen from '../components/SettingsScreen';
import AnalysisScreen from '../components/AnalysisScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="ShoppingList" component={ShoppingListScreen} />
        <Stack.Screen name="ShoppingListHistory" component={ShoppingListHistoryScreen} />
        <Stack.Screen name="BudgetTracking" component={BudgetTrackingScreen} />
        <Stack.Screen name="PurchaseHistory" component={PurchaseHistoryScreen} />
        <Stack.Screen name="PurchaseDetail" component={PurchaseDetailScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Analysis" component={AnalysisScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
