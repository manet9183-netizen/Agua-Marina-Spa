import { Redirect, useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Casilla } from '@/components/ui/Casilla';
import { loginStyles as styles } from '@/constants/Styles/login.styles';
import { colors, fonts, shadow } from '@/constants/theme';
import { useSession } from '@/hooks/useSession';
import { ApiError, iniciarSesion, solicitarRecuperacion } from '@/lib/api';
import { validarCorreo } from '@/lib/validation';

export default function Login() {
  const router = useRouter();
  const { listo, usuario } = useSession();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [mantener, setMantener] = useState(false);
  const [error, setError] = useState<string>();
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string>();
  const { width } = useWindowDimensions();
  const W = Math.min(width - 48, 420); // ancho de la sirena (proporción 1500 × 541, como en la web)
  const alto = W / (1500 / 541);
  const fs = W * 0.145;

  if (listo && usuario?.rol === 'admin') return <Redirect href="/agenda" />;

  const enviar = async () => {
    setError(undefined);
    const e = validarCorreo(correo);
    if (e) return setError(e);
    if (!password) return setError('Escribe tu contraseña.');
    setCargando(true);
    try {
      await iniciarSesion(correo, password, 'admin', mantener);
      router.replace('/agenda');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setCargando(false);
    }
  };

  // Manda el enlace para elegir otra contraseña al correo escrito (se abre desde el correo, en el navegador).
  const olvide = async () => {
    setError(undefined); setAviso(undefined);
    const e = validarCorreo(correo);
    if (e) return setError('Escribe tu correo arriba y vuelve a tocar «¿Olvidaste tu contraseña?».');
    try {
      await solicitarRecuperacion(correo.trim());
      setAviso('Si hay una cuenta con ese correo, te enviamos un enlace para elegir una contraseña nueva. Revisa también la carpeta de spam. El enlace dura 1 hora.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo enviar el enlace. Inténtalo de nuevo.');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.perla }} behavior="padding">
      {/* Fondo igual al de la web: degradado agua → perla → loto */}
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id="fondo" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.aguaSuave} />
            <Stop offset="0.55" stopColor={colors.perla} />
            <Stop offset="1" stopColor={colors.lotoSuave} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#fondo)" />
      </Svg>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: 48, paddingBottom: 48 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Animated.View entering={FadeInDown.duration(600)}>
          <View accessibilityRole="image" accessibilityLabel="Agua Marina · Clínica de belleza y spa" style={{ width: W, height: alto + W * 0.2 }}>
            <Image source={require('@/assets/images/sirena.png')} resizeMode="contain" style={{ position: 'absolute', left: 0, top: 0, width: W, height: alto }} />
            <View style={{ position: 'absolute', left: W * 0.1, top: W * 0.1 }}>
              <Text style={{ fontSize: fs, lineHeight: fs * 1.06, letterSpacing: fs * 0.08, color: colors.textoSecundario, fontWeight: '200' }}>AGUA{'\n'}MARINA</Text>
              <Text style={{ fontSize: Math.max(11, W * 0.031), letterSpacing: Math.max(11, W * 0.031) * 0.16, color: colors.textoTenue, fontWeight: '300', marginTop: W * 0.012 }}>Clínica de belleza & Spa</Text>
            </View>
          </View>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.titulo, fontSize: 32, lineHeight: 36, fontWeight: '600', color: colors.texto, marginTop: 8 }}>Todo lo que necesitas, en un solo lugar.</Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.textoSecundario, marginTop: 10, marginBottom: 24 }}>Consulta servicios y productos, agenda tu cita en minutos y conserva tu historial en un solo lugar.</Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.duration(600).delay(150)} style={[styles.card, shadow.tarjeta]}>
        <Text style={styles.subtitle}>BIENVENIDO DE NUEVO</Text>
        <Text style={styles.title}>Inicia sesión</Text>
        <Text style={styles.description}>Explora productos únicos y servicios de confianza.</Text>

        {error ? <Text style={{ color: '#b91c1c', marginBottom: 12, fontSize: 13 }}>{error}</Text> : null}
        {aviso ? <Text style={{ color: colors.exito, marginBottom: 12, fontSize: 13 }}>{aviso}</Text> : null}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            placeholder="johanna@gmail.com"
            placeholderTextColor="#888"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={correo}
            onChangeText={setCorreo}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Contraseña</Text>
          <View style={styles.passwordWrapper}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="•••••••••"
              placeholderTextColor="#888"
              secureTextEntry={!ver}
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={enviar}
            />
            <Pressable style={styles.showButton} onPress={() => setVer((v) => !v)}>
              <Text style={styles.showText}>{ver ? 'Ocultar' : 'Ver'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.rowOptions}>
          <Casilla texto="Mantener sesión iniciada" marcada={mantener} onChange={setMantener} />
          <Pressable accessibilityRole="link" hitSlop={8} onPress={olvide}><Text style={styles.linkText}>¿Olvidaste tu contraseña?</Text></Pressable>
        </View>

        <Pressable style={[styles.submitButton, cargando && { opacity: 0.6 }]} onPress={enviar} disabled={cargando}>
          {cargando ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Ingresar →</Text>}
        </Pressable>

      </Animated.View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
