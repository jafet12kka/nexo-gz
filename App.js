import 'react-native-url-polyfill/auto';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://klfytwpeakyfbojjxhmx.supabase.co',
  'sb_publishable_PruIQUutExx_KfOQCqWCiw__CyTuvAs',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

export default function App() {
  const [user, setUser] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [modo, setModo] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [chatCon, setChatCon] = useState(null);
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [conversaciones, setConversaciones] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) { setPerfil(null); return; }
    supabase.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setPerfil(data));
    cargarConversaciones();
  }, [user]);

  const cargarConversaciones = async () => {
    if (!user) return;
    const { data } = await supabase.from('messages').select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false }).limit(50);
    const ids = [...new Set((data || []).map(m => m.sender_id === user.id ? m.receiver_id : m.sender_id))];
    if (!ids.length) return setConversaciones([]);
    const { data: perfiles } = await supabase.from('profiles').select('*').in('id', ids);
    setConversaciones(perfiles || []);
  };

  useEffect(() => {
    if (!chatCon || !user) return;
    const cargar = async () => {
      const { data } = await supabase.from('messages').select('*')
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${chatCon.id}),and(sender_id.eq.${chatCon.id},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true });
      setMensajes(data || []);
    };
    cargar();
    const canal = supabase.channel('chat-' + chatCon.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, cargar)
      .subscribe();
    return () => supabase.removeChannel(canal);
  }, [chatCon]);

  const enviar = async () => {
    const t = texto.trim();
    if (!t || !chatCon) return;
    setTexto('');
    const { error } = await supabase.from('messages').insert({ sender_id: user.id, receiver_id: chatCon.id, content: t });
    if (error) Alert.alert('Error', error.message);
  };

  const registrar = async () => {
    const u = username.trim().toLowerCase().replace('@', '');
    if (!u || !email.trim() || pass.length < 6) return Alert.alert('Faltan datos', 'Usuario, correo y clave de 6+ caracteres');
    setCargando(true);
    const { data: existe } = await supabase.from('profiles').select('id').eq('username', u).maybeSingle();
    if (existe) { setCargando(false); return Alert.alert('Ese @ ya existe', 'Prueba con otro usuario'); }
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pass });
    if (error) { setCargando(false); return Alert.alert('Error', error.message); }
    if (data.user) {
      const { error: e2 } = await supabase.from('profiles').insert({ id: data.user.id, username: u, display_name: u });
      if (e2) Alert.alert('Error creando perfil', e2.message);
    }
    setCargando(false);
  };

  const entrar = async () => {
    setCargando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass });
    setCargando(false);
    if (error) Alert.alert('Error', 'Correo o clave incorrectos');
  };

  const buscar = async (textoBusqueda) => {
    setBusqueda(textoBusqueda);
    const q = textoBusqueda.trim().toLowerCase().replace('@', '');
    if (!q) return setResultados([]);
    const { data } = await supabase.from('profiles').select('*').ilike('username', `%${q}%`).neq('id', user.id).limit(20);
    setResultados(data || []);
  };

  if (!user) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        <StatusBar style="light" />
        <Text style={styles.logo}>NEXO GG</Text>
        <Text style={styles.sub}>Tu comunidad gamer en un solo lugar</Text>
        {modo === 'registro' && (
          <TextInput style={styles.input} placeholder="@usuario" placeholderTextColor="#888" autoCapitalize="none" value={username} onChangeText={setUsername} />
        )}
        <TextInput style={styles.input} placeholder="Correo" placeholderTextColor="#888" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={styles.input} placeholder="Contraseña" placeholderTextColor="#888" secureTextEntry value={pass} onChangeText={setPass} />
        <TouchableOpacity style={styles.button} onPress={modo === 'registro' ? registrar : entrar}>
          <Text style={styles.buttonText}>{cargando ? 'CARGANDO...' : modo === 'registro' ? 'CREAR CUENTA' : 'ENTRAR A JUGAR'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setModo(modo === 'registro' ? 'login' : 'registro')}>
          <Text style={styles.cambiar}>{modo === 'registro' ? 'Ya tengo cuenta, entrar' : 'No tengo cuenta, registrarme'}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (chatCon) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        <TouchableOpacity onPress={() => { setChatCon(null); cargarConversaciones(); }}>
          <Text style={styles.cambiar}>← Volver</Text>
        </TouchableOpacity>
        <Text style={styles.chatTitulo}>@{chatCon.username}</Text>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
          {mensajes.map((m) => (
            <View key={m.id} style={[styles.burbuja, m.sender_id === user.id ? styles.mia : styles.suya]}>
              <Text style={styles.burbujaTexto}>{m.content}</Text>
            </View>
          ))}
          {!mensajes.length && <Text style={styles.cardText}>Sin mensajes aún. Di hola ps 👋</Text>}
        </ScrollView>
        <View style={styles.filaEnviar}>
          <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]} placeholder="Escribe un mensaje..." placeholderTextColor="#888" value={texto} onChangeText={setTexto} />
          <TouchableOpacity style={styles.enviar} onPress={enviar}><Text style={styles.buttonText}>➤</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <StatusBar style="light" />
      <Text style={styles.logo}>NEXO GG</Text>
      <Text style={styles.sub}>Hola @{perfil?.username || '...'} 🔥</Text>
      <TextInput style={styles.input} placeholder="🔍 Buscar @usuario" placeholderTextColor="#888" autoCapitalize="none" value={busqueda} onChangeText={buscar} />
      {resultados.map((p) => (
        <TouchableOpacity key={p.id} style={styles.card} onPress={() => setChatCon(p)}>
          <Text style={styles.cardTitle}>@{p.username}</Text>
          <Text style={styles.cardText}>Toca para enviar mensaje 💬</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.seccion}>💬 Mensajes</Text>
      {conversaciones.map((p) => (
        <TouchableOpacity key={p.id} style={styles.card} onPress={() => setChatCon(p)}>
          <Text style={styles.cardTitle}>@{p.username}</Text>
          <Text style={styles.cardText}>Abrir conversación</Text>
        </TouchableOpacity>
      ))}
      {!conversaciones.length && <Text style={styles.cardText}>Busca un @usuario para empezar a chatear.</Text>}
      <View style={[styles.card, { marginTop: 16 }]}><Text style={styles.cardTitle}>🎮 Salas activas</Text><Text style={styles.cardText}>Encuentra jugadores y arma tu equipo.</Text></View>
      <View style={styles.card}><Text style={styles.cardTitle}>🏆 Torneos</Text><Text style={styles.cardText}>Compite y sube en el ranking.</Text></View>
      <TouchableOpacity style={styles.salir} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.buttonText}>CERRAR SESIÓN</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0B12', padding: 24, paddingTop: 60 },
  logo: { color: '#A855F7', fontSize: 42, fontWeight: '900', textAlign: 'center' },
  sub: { color: '#CCCCCC', fontSize: 16, textAlign: 'center', marginBottom: 32 },
  seccion: { color: '#FFF', fontSize: 22, fontWeight: '900', marginVertical: 16 },
  chatTitulo: { color: '#FFF', fontSize: 26, fontWeight: '900', marginVertical: 16 },
  card: { backgroundColor: '#171724', borderRadius: 16, padding: 20, marginBottom: 16 },
  cardTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  cardText: { color: '#AAAAAA', fontSize: 15 },
  button: { backgroundColor: '#A855F7', borderRadius: 14, padding: 18, marginTop: 12 },
  salir: { backgroundColor: '#2A2A3A', borderRadius: 14, padding: 18, marginTop: 12 },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  cambiar: { color: '#A855F7', fontSize: 16, fontWeight: 'bold', marginTop: 20 },
  input: { backgroundColor: '#171724', color: '#FFF', borderRadius: 14, padding: 16, marginBottom: 14, fontSize: 16 },
  burbuja: { borderRadius: 16, padding: 12, marginBottom: 10, maxWidth: '80%' },
  mia: { backgroundColor: '#A855F7', alignSelf: 'flex-end' },
  suya: { backgroundColor: '#171724', alignSelf: 'flex-start' },
  burbujaTexto: { color: '#FFF', fontSize: 16 },
  filaEnviar: { flexDirection: 'row', gap: 10, paddingBottom: 24 },
  enviar: { backgroundColor: '#A855F7', borderRadius: 14, paddingHorizontal: 20, justifyContent: 'center' },
});
