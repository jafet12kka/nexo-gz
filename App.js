import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export default function App() {
  const [pantalla, setPantalla] = useState('inicio');
  const [texto, setTexto] = useState('');
  const [mensajes, setMensajes] = useState(['Bienvenido a NEXO GG 🔥']);

  const enviar = () => {
    if (!texto.trim()) return;
    setMensajes([...mensajes, texto]);
    setTexto('');
  };

  if (pantalla === 'chat') {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        <TouchableOpacity onPress={() => setPantalla('inicio')}>
          <Text style={styles.volver}>← Volver</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>💬 Comunidad</Text>
        <ScrollView style={{ flex: 1 }}>
          {mensajes.map((m, i) => (
            <View key={i} style={styles.card}>
              <Text style={styles.cardText}>{m}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.fila}>
          <TextInput
            style={styles.input}
            placeholder="Escribe un mensaje..."
            placeholderTextColor="#888"
            value={texto}
            onChangeText={setTexto}
          />
          <TouchableOpacity style={styles.enviar} onPress={enviar}>
            <Text style={styles.buttonText}>➤</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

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
      <TouchableOpacity style={styles.button} onPress={() => setPantalla('chat')}>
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
  volver: { color: '#A855F7', fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
  fila: { flexDirection: 'row', gap: 10, marginBottom: 30 },
  input: { flex: 1, backgroundColor: '#171724', color: '#FFF', borderRadius: 14, padding: 14 },
  enviar: { backgroundColor: '#A855F7', borderRadius: 14, paddingHorizontal: 18, justifyContent: 'center' },
});
