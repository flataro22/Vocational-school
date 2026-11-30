// App.js
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ThemeProvider, useTheme } from './src/theme/ThemeContext';

import LoginScreen from './src/screens/student/LoginScreen';
import ResetPasswordScreen from './src/screens/student/ResetPasswordScreen';
import ResetCodeScreen from './src/screens/student/ResetCodeScreen';

import DashboardScreen from './src/screens/student/DashboardScreen';
import ProgramCatalogScreen from './src/screens/student/ProgramCatalogScreen';
import ApplicationStatusScreen from './src/screens/student/ApplicationStatusScreen';
import EnrollmentScreen from './src/screens/student/EnrollmentScreen';
import RegistrationScreen from './src/screens/student/RegistrationScreen';
import MyUnitsScreen from './src/screens/student/MyUnitsScreen';
import RegistrationSlipScreen from './src/screens/student/RegistrationSlipScreen';
import ProfileScreen from './src/screens/student/ProfileScreen';
import PaymentsScreen from './src/screens/student/PaymentsScreen';
import AnnouncementsScreen from './src/screens/student/AnnouncementsScreen';

import AdminScreen from './src/screens/admin/AdminScreen';

const Stack = createNativeStackNavigator();

function InnerApp() {
  const { mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {/* Auth — no self-registration */}
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        <Stack.Screen name="ResetCode" component={ResetCodeScreen} />

        {/* Student */}
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="ProgramCatalog" component={ProgramCatalogScreen} />
        <Stack.Screen name="ApplicationStatus" component={ApplicationStatusScreen} />
        <Stack.Screen name="Enrollment" component={EnrollmentScreen} />
        <Stack.Screen name="Registration" component={RegistrationScreen} />
        <Stack.Screen name="MyUnits" component={MyUnitsScreen} />
        <Stack.Screen name="RegistrationSlip" component={RegistrationSlipScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Payments" component={PaymentsScreen} />
        <Stack.Screen name="Announcements" component={AnnouncementsScreen} />

        {/* Admin */}
        <Stack.Screen name="Admin" component={AdminScreen} />
      </Stack.Navigator>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <NavigationContainer>
        <InnerApp />
      </NavigationContainer>
    </ThemeProvider>
  );
}