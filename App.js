import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export default function App() {
  return (
    <ScrollView style={styles.container}>
      <StatusBar style="light" />
      <Text style={styles.logo}>NEXO GG</Text>
      <Text style={styles.sub}>Tu comunidad gamer en un solo lugar</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🎮 Salas activas</Text>
        <Text style={styles.cardText}>Encuentra jugadores y arma tu equipo al instante.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🏆 Torneos</Text>
        <Text style={styles.cardText}>Compite, suma puntos y sube en el ranking.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💬 Comunidad</Text>
        <Text style={styles.cardText}>Habla con otros jugadores de Perú y Latam.</Text>
      </View>
      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>ENTRAR A JUGAR</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0B12', padding: 24, paddingTop: 60 },
  logo: { color: '#A855F7', fontSize: 42, fontWeight: '900', textAlign: 'center' },
  sub: { color: '#CCCCCC', fontSize: 16, textAlign: 'center', marginBottom: 32 },
  card: { backgroundColor: '#171724', borderRadius: 16, padding: 20, marginBottom: 16 },
  cardTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  cardText: { color: '#AAAAAA', fontSize: 15 },
  button: { backgroundColor: '#A855F7', borderRadius: 14, padding: 18, marginTop: 12, marginBottom: 40 },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', textAlign: 'center' },
});
