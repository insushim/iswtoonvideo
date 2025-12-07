import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { useAuthStore } from '@/lib/store';

const colors = Colors.dark;

export default function SettingsScreen() {
  const { user } = useAuthStore();
  const [notifications, setNotifications] = useState(true);
  const [autoPlay, setAutoPlay] = useState(true);
  const [highQuality, setHighQuality] = useState(false);
  const [saveToGallery, setSaveToGallery] = useState(true);

  const handleDeleteAccount = () => {
    Alert.alert(
      '계정 삭제',
      '정말로 계정을 삭제하시겠습니까? 이 작업은 되돌릴 수 없으며 모든 데이터가 영구 삭제됩니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () => {
            // TODO: Implement account deletion
            Alert.alert('알림', '계정 삭제 기능은 준비 중입니다.');
          },
        },
      ]
    );
  };

  const handleClearCache = () => {
    Alert.alert(
      '캐시 삭제',
      '모든 캐시 데이터를 삭제하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          onPress: () => {
            Alert.alert('완료', '캐시가 삭제되었습니다.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>설정</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Account Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>계정</Text>
        <View style={styles.card}>
          <SettingItem
            icon="person"
            label="프로필 수정"
            onPress={() => router.push('/settings/profile')}
          />
          <SettingItem
            icon="key"
            label="비밀번호 변경"
            onPress={() => router.push('/settings/password')}
          />
          <SettingItem
            icon="card"
            label="구독 관리"
            value={user?.plan || 'FREE'}
            onPress={() => router.push('/settings/subscription')}
          />
          <SettingItem
            icon="diamond"
            label="크레딧 충전"
            value={`${user?.credits || 0} 크레딧`}
            onPress={() => router.push('/settings/credits')}
          />
        </View>
      </View>

      {/* Preferences Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>환경설정</Text>
        <View style={styles.card}>
          <SettingSwitch
            icon="notifications"
            label="푸시 알림"
            value={notifications}
            onValueChange={setNotifications}
          />
          <SettingSwitch
            icon="play-circle"
            label="자동 재생"
            value={autoPlay}
            onValueChange={setAutoPlay}
          />
          <SettingSwitch
            icon="sparkles"
            label="고품질 출력"
            description="더 많은 크레딧을 사용합니다"
            value={highQuality}
            onValueChange={setHighQuality}
          />
          <SettingSwitch
            icon="download"
            label="갤러리에 자동 저장"
            value={saveToGallery}
            onValueChange={setSaveToGallery}
          />
        </View>
      </View>

      {/* Voice Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>음성 설정</Text>
        <View style={styles.card}>
          <SettingItem
            icon="mic"
            label="기본 TTS 설정"
            value="Edge TTS"
            onPress={() => router.push('/settings/tts')}
          />
          <SettingItem
            icon="musical-notes"
            label="기본 BGM 설정"
            onPress={() => router.push('/settings/bgm')}
          />
          <SettingItem
            icon="recording"
            label="내 음성 클로닝"
            onPress={() => router.push('/settings/voice-clone')}
          />
        </View>
      </View>

      {/* Storage Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>저장공간</Text>
        <View style={styles.card}>
          <SettingItem
            icon="folder"
            label="캐시 삭제"
            value="128MB"
            onPress={handleClearCache}
          />
          <SettingItem
            icon="cloud-download"
            label="오프라인 저장"
            value="5개 영상"
            onPress={() => router.push('/settings/offline')}
          />
        </View>
      </View>

      {/* Support Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>지원</Text>
        <View style={styles.card}>
          <SettingItem
            icon="help-circle"
            label="도움말"
            onPress={() => router.push('/settings/help')}
          />
          <SettingItem
            icon="chatbubble"
            label="문의하기"
            onPress={() => router.push('/settings/contact')}
          />
          <SettingItem
            icon="star"
            label="앱 평가하기"
            onPress={() => {
              // TODO: Link to app store
            }}
          />
        </View>
      </View>

      {/* Legal Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>법적 고지</Text>
        <View style={styles.card}>
          <SettingItem
            icon="document-text"
            label="이용약관"
            onPress={() => router.push('/settings/terms')}
          />
          <SettingItem
            icon="shield"
            label="개인정보처리방침"
            onPress={() => router.push('/settings/privacy')}
          />
          <SettingItem
            icon="information-circle"
            label="오픈소스 라이센스"
            onPress={() => router.push('/settings/licenses')}
          />
        </View>
      </View>

      {/* Danger Zone */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.destructive }]}>
          위험 구역
        </Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
            <Ionicons name="trash" size={20} color={colors.destructive} />
            <Text style={styles.deleteButtonText}>계정 삭제</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Version */}
      <Text style={styles.version}>WebtoonCinema v1.0.0</Text>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function SettingItem({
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
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <Ionicons name={icon as any} size={22} color={colors.mutedForeground} />
      <Text style={styles.settingLabel}>{label}</Text>
      <View style={styles.settingRight}>
        {value && <Text style={styles.settingValue}>{value}</Text>}
        <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
      </View>
    </TouchableOpacity>
  );
}

function SettingSwitch({
  icon,
  label,
  description,
  value,
  onValueChange,
}: {
  icon: string;
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.settingItem}>
      <Ionicons name={icon as any} size={22} color={colors.mutedForeground} />
      <View style={styles.settingContent}>
        <Text style={styles.settingLabel}>{label}</Text>
        {description && <Text style={styles.settingDescription}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.muted, true: colors.primary + '80' }}
        thumbColor={value ? colors.primary : colors.mutedForeground}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 60,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.foreground,
  },
  section: {
    padding: 16,
    paddingTop: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedForeground,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    flex: 1,
    fontSize: 15,
    color: colors.foreground,
  },
  settingDescription: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  settingValue: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.destructive,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 16,
  },
});
