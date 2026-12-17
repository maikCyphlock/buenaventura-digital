import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  FloorNumber,
  MALL_STORES,
  ORIGIN_PRESETS,
} from '../data/mallData';

interface OriginPickerModalProps {
  visible: boolean;
  currentOriginNodeId: string;
  onSelectOrigin: (nodeId: string, label: string, floor: FloorNumber) => void;
  onClose: () => void;
}

export const OriginPickerModal: React.FC<OriginPickerModalProps> = ({
  visible,
  currentOriginNodeId,
  onSelectOrigin,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>¿Dónde estás ahora?</Text>
              <Text style={styles.subtitle}>
                Elige tu punto de partida dentro de C.C. Buenaventura
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#141414" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.list}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionLabel}>ACCESOS Y PUNTOS CLAVE</Text>
            {ORIGIN_PRESETS.map((preset) => {
              const active = preset.nodeId === currentOriginNodeId;
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => {
                    onSelectOrigin(preset.nodeId, preset.label, preset.floor);
                    onClose();
                  }}
                >
                  <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                    <Ionicons
                      name="navigate"
                      size={18}
                      color={active ? '#FFFFFF' : '#276EF1'}
                    />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{preset.label}</Text>
                    <Text style={styles.rowSub}>{preset.subtitle}</Text>
                  </View>
                  {active && (
                    <Ionicons name="checkmark-circle" size={22} color="#276EF1" />
                  )}
                </TouchableOpacity>
              );
            })}

            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>
              O DESDE UNA TIENDA
            </Text>
            {MALL_STORES.map((store) => {
              const active = store.doorNodeId === currentOriginNodeId;
              return (
                <TouchableOpacity
                  key={store.id}
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => {
                    onSelectOrigin(store.doorNodeId, store.name, store.floor);
                    onClose();
                  }}
                >
                  <View style={[styles.iconWrap, { backgroundColor: '#F3F3F3' }]}>
                    <Ionicons name="storefront-outline" size={18} color="#333333" />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{store.name}</Text>
                    <Text style={styles.rowSub}>
                      {store.levelLabel} · {store.local}
                    </Text>
                  </View>
                  {active && (
                    <Ionicons name="checkmark-circle" size={22} color="#276EF1" />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '78%',
    paddingHorizontal: 18,
    paddingBottom: 28,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D6D6D6',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111111',
  },
  subtitle: {
    fontSize: 13,
    color: '#666666',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flexGrow: 0,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#767676',
    letterSpacing: 0.9,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 4,
  },
  rowActive: {
    backgroundColor: '#F3F3F3',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconWrapActive: {
    backgroundColor: '#000000',
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#141414',
  },
  rowSub: {
    fontSize: 12,
    color: '#6B6B6B',
    marginTop: 1,
  },
});
