import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/colors';
import { useAuthStore } from '@/lib/store';
import { authApi } from '@/lib/api';

const colors = Colors.dark;

export default function ProfileScreen() {
  const { user, logout } = useAuthStore();

  const handleLogout = async () => {
    Alert.alert('로그아웃', '정말 로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: async () => {
          await authApi.logout();
          logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Profile Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user?.name?.charAt(0) || user?.email?.charAt(0) || 'U'}
          </Text>
        </View>
        <Text style={styles.name}>{user?.name || '사용자'}</Text>
        <Text style={styles.email}>{user?.email}</Text>

        {/* Credits */}
        <LinearGradient
          colors={[colors.primary, '#a855f7']}
          style={styles.creditsCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.creditsContent}>
            <Ionicons name="diamond" size={24} color="#fff" />
            <View>
              <Text style={styles.creditsLabel}>보유 크레딧</Text>
              <Text style={styles.creditsValue}>{user?.credits || 0}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.chargeButton}>
            <Text style={styles.chargeButtonText}>충전</Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>

      {/* Plan */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>구독 플랜</Text>
        <View style={styles.planCard}>
          <View style={styles.planBadge}>
            <Text style={styles.planBadgeText}>{user?.plan || 'FREE'}</Text>
          </View>
          <Text style={styles.planDesc}>
            {user?.plan === 'FREE'
              ? '무료 플랜을 사용 중입니다'
              : '프리미엄 기능을 이용할 수 있습니다'}
          </Text>
          {user?.plan === 'FREE' && (
            <TouchableOpacity style={styles.upgradeButton}>
              <Text style={styles.upgradeButtonText}>업그레이드</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Menu */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>설정</Text>
        <View style={styles.menuCard}>
          <MenuItem icon="person" label="프로필 수정" onPress={() => {}} />
          <MenuItem icon="notifications" label="알림 설정" onPress={() => {}} />
          <MenuItem icon="moon" label="다크 모드" onPress={() => {}} />
          <MenuItem icon="language" label="언어" value="한국어" onPress={() => {}} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>지원</Text>
        <View style={styles.menuCard}>
          <MenuItem icon="help-circle" label="도움말" onPress={() => {}} />
          <MenuItem icon="chatbubble" label="문의하기" onPress={() => {}} />
          <MenuItem icon="document-text" label="이용약관" onPress={() => {}} />
          <MenuItem icon="shield" label="개인정보처리방침" onPress={() => {}} />
        </View>
      </View>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out" size={20} color={colors.destructive} />
        <Text style={styles.logoutText}>로그아웃</Text>
      </TouchableOpacity>

      {/* Version */}
      <Text style={styles.version}>버전 1.0.0</Text>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function MenuItem({
  icon,
  label,
  value,
  onPress,
}: {
  icon: string;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <Ionicons name={icon as any} size={22} color={colors.mutedForeground} />
      <Text style={styles.menuLabel}>{label}</Text>
      <View style={styles.menuRight}>
        {value && <Text style={styles.menuValue}>{value}</Text>}
        <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    alignItems: 'center',
    padding: 20,
    paddingTop: 10,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  name: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.foreground,
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  creditsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
    padding: 16,
    borderRadius: 16,
  },
  creditsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  creditsLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  creditsValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  chargeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
  },
  chargeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  section: {
    padding: 20,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.mutedForeground,
    marginBottom: 12,
    marginLeft: 4,
  },
  planCard: {
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  planBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.primary + '20',
    borderRadius: 20,
  },
  planBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  planDesc: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  upgradeButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.primary,
    borderRadius: 10,
  },
  upgradeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  menuCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    color: colors.foreground,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  menuValue: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    padding: 16,
    backgroundColor: colors.destructive + '10',
    borderRadius: 12,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.destructive,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 24,
  },
});
