import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { colors } from '@/constants/theme';

interface Props {
  visible: boolean;
  onCodigo: (codigo: string) => void;
  onCerrar: () => void;
}

/**
 * Escáner de códigos de barras con la cámara (EAN-13/8, UPC, Code 128/39, QR). Pide el permiso
 * de cámara la primera vez; entrega el primer código leído y se cierra (un solo disparo, para
 * que la cámara no repita la lectura mientras se cierra el modal).
 */
export function EscanerCodigo({ visible, onCodigo, onCerrar }: Props) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const leido = useRef(false);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar} onShow={() => { leido.current = false; }}>
      <View style={styles.contenedor}>
        {!permiso ? null : permiso.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }}
            onBarcodeScanned={({ data }) => {
              if (leido.current || !data) return;
              leido.current = true;
              onCodigo(data);
            }}
          />
        ) : (
          <View style={styles.aviso}>
            <Text style={styles.texto}>Para escanear códigos de barras la app necesita permiso para usar la cámara.</Text>
            <Button titulo={permiso.canAskAgain ? 'Permitir cámara' : 'Actívala en Ajustes del teléfono'} deshabilitado={!permiso.canAskAgain} onPress={pedirPermiso} />
          </View>
        )}
        {permiso?.granted ? (
          <View pointerEvents="none" style={styles.marco}>
            <View style={styles.guia} />
            <Text style={styles.texto}>Apunta al código de barras del producto</Text>
          </View>
        ) : null}
        <View style={styles.pie}>
          <Button bloque variante="secundario" titulo="Cancelar" onPress={onCerrar} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: '#000' },
  aviso: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  marco: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16 },
  guia: { width: '75%', height: 150, borderWidth: 3, borderColor: colors.agua, borderRadius: 16 },
  texto: { color: '#fff', fontSize: 15, textAlign: 'center' },
  pie: { position: 'absolute', left: 16, right: 16, bottom: 32 },
});
