import 'react-native-url-polyfill/auto';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://klfytwpeakyfbojjxhmx.supabase.co',
  'sb_publishable_PruIQUutExx_KfOQCqWCiw__CyTuvAs',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

const enLinea = (p) => p?.last_seen && (Date.now() - new Date(p.last_seen).getTime()) < 120000;

const estado = (p) => {
  if (!p?.last_seen) return 'Desconectado';
  const min = Math.floor((Date.now() - new Date(p.last_seen).getTime()) / 60000);
  if (min < 2) return 'En línea';
  if (min < 60) return `Activo hace ${min} min`;
  if (min < 1440) return `Activo hace ${Math.floor(min / 60)} h`;
  return `Activo hace ${Math.floor(min / 1440)} d`;
};

const hora = (f) => {
  if (!f) return '';
  const d = new Date(f);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const Avatar = ({ p, size = 56 }) => (
  <View>
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarTexto, { fontSize: size * 0.42 }]}>{(p?.username || '?')[0].toUpperCase()}</Text>
    </View>
    {enLinea(p) && <View style={styles.puntoVerde} />}
  </View>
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
  const [personas, setPersonas] = useState([]);
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState('chats');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const cargarTodo = async (uid) => {
    const { data: todos } = await supabase.from('profiles').select('*').neq('id', uid).limit(50);
    setPersonas(todos || []);
    const { data } = await supabase.from('messages').select('*')
      .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
      .order('created_at', { ascending: false }).limit(100);
    const vistos = {};
    (data || []).forEach((m) => {
      const otro = m.sender_id === uid ? m.receiver_id : m.sender_id;
      if (!vistos[otro]) vistos[otro] = m;
    });
    const lista = Object.keys(vistos).map((id) => ({
      perfil: (todos || []).find((p) => p.id === id) || { id, username: 'usuario' },
      ultimo: vistos[id],
    })).sort((a, b) => new Date(b.ultimo.created_at) - new Date(a.ultimo.created_at));
    setConversaciones(lista);
  };

  useEffect(() => {
    if (!user) { setPerfil(null); return; }
    supabase.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setPerfil(data));
    const latido = () => supabase.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', user.id);
    latido();
    cargarTodo(user.id);
    const t = setInterval(() => { latido(); cargarTodo(user.id); }, 30000);
    return () => clearInterval(t);
  }, [user]);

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

  const buscar = async (t) => {
    setBusqueda(t);
    const q = t.trim().toLowerCase().replace('@', '');
    if (!q) return setResultados([]);
    const { data } = await supabase.from('profiles').select('*').ilike('username', `%${q}%`).neq('id', user.id).limit(20);
    setResultados(data || []);
  };

  if (!user) {
    return (
      <ScrollView style={styles.login} contentContainerStyle={{ padding: 24, paddingTop: 70, paddingBottom: 40 }}>
        <StatusBar style="light" />
        <Text style={styles.logo}>NEXO GZ</Text>
        <Text style={styles.sub}>Tu comunidad gamer en un solo lugar</Text>
        {modo === 'registro' && <TextInput style={styles.inputOscuro} placeholder="@usuario" placeholderTextColor="#888" autoCapitalize="none" value={username} onChangeText={setUsername} />}
        <TextInput style={styles.inputOscuro} placeholder="Correo" placeholderTextColor="#888" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={styles.inputOscuro} placeholder="Contraseña" placeholderTextColor="#888" secureTextEntry value={pass} onChangeText={setPass} />
        <TouchableOpacity style={styles.boton} onPress={modo === 'registro' ? registrar : entrar}>
          <Text style={styles.botonTexto}>{cargando ? 'CARGANDO...' : modo === 'registro' ? 'CREAR CUENTA' : 'ENTRAR A JUGAR'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setModo(modo === 'registro' ? 'login' : 'registro')}>
          <Text style={styles.cambiar}>{modo === 'registro' ? 'Ya tengo cuenta, entrar' : 'No tengo cuenta, registrarme'}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (chatCon) {
    const actual = personas.find((p) => p.id === chatCon.id) || chatCon;
    return (
      <View style={styles.pantalla}>
        <StatusBar style="dark" />
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={() => { setChatCon(null); cargarTodo(user.id); }}>
            <Text style={styles.flecha}>←</Text>
          </TouchableOpacity>
          <Avatar p={actual} size={42} />
          <View style={{ flex: 1 }}>
            <Text style={styles.nombre}>@{actual.username}</Text>
            <Text style={[styles.estado, enLinea(actual) && { color: '#31A24C' }]}>{estado(actual)}</Text>
          </View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 20 }}>
          {mensajes.map((m) => (
            <View key={m.id} style={[styles.burbuja, m.sender_id === user.id ? styles.mia : styles.suya]}>
              <Text style={m.sender_id === user.id ? styles.textoMio : styles.textoSuyo}>{m.content}</Text>
            </View>
          ))}
          {!mensajes.length && <Text style={styles.vacio}>Sin mensajes aún. Di hola ps 👋</Text>}
        </ScrollView>
        <View style={styles.filaEnviar}>
          <TextInput style={styles.inputChat} placeholder="Aa" placeholderTextColor="#888" value={texto} onChangeText={setTexto} />
          <TouchableOpacity onPress={enviar}><Text style={styles.enviarIcono}>➤</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  const filaUsuario = (p, sub, fecha) => (
    <TouchableOpacity key={p.id} style={styles.fila} onPress={() => setChatCon(p)}>
      <Avatar p={p} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.nombre}>@{p.username}</Text>
        <Text style={styles.ultimo} numberOfLines={1}>{sub}</Text>
      </View>
      {!!fecha && <Text style={styles.hora}>{hora(fecha)}</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={styles.pantalla}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setMenu(true)}><Text style={styles.menuIcono}>☰</Text></TouchableOpacity>
        <Text style={styles.titulo}>NEXO GZ</Text>
        <Text style={styles.menuIcono}>✎</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={styles.buscador}>
          <Text>🔍 </Text>
          <TextInput style={{ flex: 1, fontSize: 16 }} placeholder="Buscar" placeholderTextColor="#65676B" autoCapitalize="none" value={busqueda} onChangeText={buscar} />
        </View>

        {!!busqueda && resultados.map((p) => filaUsuario(p, estado(p)))}
        {!!busqueda && !resultados.length && <Text style={styles.vacio}>No se encontró ese @usuario</Text>}

        {!busqueda && tab === 'chats' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10 }}>
              <View style={styles.historia}>
                <View style={[styles.avatar, styles.avatarMas]}><Text style={{ fontSize: 26, color: '#050505' }}>+</Text></View>
                <Text style={styles.historiaTexto}>Tu historia</Text>
              </View>
              {personas.map((p) => (
                <TouchableOpacity key={p.id} style={styles.historia} onPress={() => setChatCon(p)}>
                  <Avatar p={p} size={62} />
                  <Text style={styles.historiaTexto} numberOfLines={1}>@{p.username}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {conversaciones.map((c) => filaUsuario(c.perfil,
              (c.ultimo.sender_id === user.id ? 'Tú: ' : '') + c.ultimo.content, c.ultimo.created_at))}
            {!conversaciones.length && <Text style={styles.vacio}>Busca un @usuario para empezar a chatear.</Text>}
          </>
        )}

        {!busqueda && tab === 'personas' && (
          <>
            <Text style={styles.seccion}>Personas</Text>
            {personas.map((p) => filaUsuario(p, estado(p)))}
          </>
        )}
      </ScrollView>

      <View style={styles.tabs}>
        <TouchableOpacity style={styles.tab} onPress={() => setTab('chats')}>
          <Text style={[styles.tabIcono, tab === 'chats' && styles.tabActivo]}>💬</Text>
          <Text style={[styles.tabTexto, tab === 'chats' && styles.tabActivo]}>Chats</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tab} onPress={() => setTab('personas')}>
          <Text style={[styles.tabIcono, tab === 'personas' && styles.tabActivo]}>👥</Text>
          <Text style={[styles.tabTexto, tab === 'personas' && styles.tabActivo]}>Personas</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tab} onPress={() => setMenu(true)}>
          <Avatar p={perfil} size={28} />
          <Text style={styles.tabTexto}>Perfil</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={menu} transparent animationType="slide" onRequestClose={() => setMenu(false)}>
        <View style={styles.fondoMenu}>
          <View style={styles.menu}>
            <TouchableOpacity onPress={() => setMenu(false)}><Text style={styles.cerrarX}>✕</Text></TouchableOpacity>
            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <Avatar p={perfil} size={84} />
              <Text style={styles.menuNombre}>@{perfil?.username || '...'}</Text>
              <Text style={styles.estado}>🟢 En línea</Text>
            </View>
            <View style={styles.opcion}><Text style={styles.opcionTexto}>👤  Mi perfil</Text></View>
            <View style={styles.opcion}><Text style={styles.opcionTexto}>⚙️  Configuración</Text></View>
            <View style={styles.opcion}><Text style={styles.opcionTexto}>🌙  Modo oscuro</Text></View>
            <TouchableOpacity style={styles.opcion} onPress={async () => {
              await supabase.from('profiles').update({ last_seen: new Date(Date.now() - 180000).toISOString() }).eq('id', user.id);
              setMenu(false);
              supabase.auth.signOut();
            }}>
              <Text style={[styles.opcionTexto, { color: '#E41E3F', fontWeight: 'bold' }]}>🚪  Cerrar sesión</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#FFFFFF', paddingTop: 48 },
  login: { flex: 1, backgroundColor: '#0B0B12' },
  logo: { color: '#A855F7', fontSize: 42, fontWeight: '900', textAlign: 'center' },
  sub: { color: '#CCCCCC', fontSize: 16, textAlign: 'center', marginBottom: 32 },
  inputOscuro: { backgroundColor: '#171724', color: '#FFF', borderRadius: 14, padding: 16, marginBottom: 14, fontSize: 16 },
  boton: { backgroundColor: '#A855F7', borderRadius: 14, padding: 18, marginTop: 12 },
  botonTexto: { color: '#FFF', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  cambiar: { color: '#A855F7', fontSize: 16, fontWeight: 'bold', marginTop: 20, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 14 },
  menuIcono: { fontSize: 24, color: '#050505' },
  titulo: { flex: 1, fontSize: 28, fontWeight: '900', color: '#0866FF' },
  buscador: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0F2F5', borderRadius: 22, marginHorizontal: 16, paddingHorizontal: 14, height: 42 },
  historia: { alignItems: 'center', width: 76, marginRight: 6 },
  historiaTexto: { fontSize: 12, color: '#050505', marginTop: 5, maxWidth: 72 },
  avatar: { backgroundColor: '#A855F7', alignItems: 'center', justifyContent: 'center' },
  avatarMas: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#F0F2F5' },
  avatarTexto: { color: '#FFF', fontWeight: 'bold' },
  puntoVerde: { position: 'absolute', right: 1, bottom: 1, width: 15, height: 15, borderRadius: 8, backgroundColor: '#31A24C', borderWidth: 2, borderColor: '#FFF' },
  fila: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 9 },
  nombre: { fontSize: 17, fontWeight: '600', color: '#050505' },
  ultimo: { fontSize: 14, color: '#65676B', marginTop: 2 },
  hora: { fontSize: 12, color: '#65676B' },
  estado: { fontSize: 13, color: '#65676B' },
  vacio: { color: '#65676B', fontSize: 15, textAlign: 'center', marginTop: 30, paddingHorizontal: 24 },
  seccion: { fontSize: 22, fontWeight: '900', color: '#050505', paddingHorizontal: 16, paddingVertical: 12 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#E4E6EB', paddingVertical: 8, paddingBottom: 18 },
  tab: { flex: 1, alignItems: 'center' },
  tabIcono: { fontSize: 24, opacity: 0.55 },
  tabTexto: { fontSize: 12, color: '#65676B', marginTop: 2 },
  tabActivo: { color: '#0866FF', opacity: 1, fontWeight: 'bold' },
  chatHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E4E6EB' },
  flecha: { fontSize: 28, color: '#0866FF', paddingHorizontal: 4 },
  burbuja: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, marginBottom: 8, maxWidth: '78%' },
  mia: { backgroundColor: '#0866FF', alignSelf: 'flex-end' },
  suya: { backgroundColor: '#F0F2F5', alignSelf: 'flex-start' },
  textoMio: { color: '#FFF', fontSize: 16 },
  textoSuyo: { color: '#050505', fontSize: 16 },
  filaEnviar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingBottom: 26 },
  inputChat: { flex: 1, backgroundColor: '#F0F2F5', borderRadius: 22, paddingHorizontal: 16, height: 42, fontSize: 16, color: '#050505' },
  enviarIcono: { fontSize: 24, color: '#0866FF' },
  fondoMenu: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  menu: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 40 },
  cerrarX: { fontSize: 20, color: '#65676B', textAlign: 'right' },
  menuNombre: { fontSize: 24, fontWeight: '900', color: '#050505', marginTop: 10 },
  opcion: { backgroundColor: '#F0F2F5', borderRadius: 14, padding: 16, marginBottom: 10 },
  opcionTexto: { fontSize: 16, color: '#050505' },
});
