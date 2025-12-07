import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

const colors = Colors.dark;

interface Notification {
  id: string;
  type: 'success' | 'info' | 'warning';
  title: string;
  message: string;
  time: string;
  read: boolean;
}

const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: '1',
    type: 'success',
    title: '영상 생성 완료',
    message: '"나의 웹툰 에피소드 1" 영상이 생성되었습니다.',
    time: '10분 전',
    read: false,
  },
  {
    id: '2',
    type: 'info',
    title: '새 기능 출시',
    message: '이제 TikTok 직접 업로드가 가능합니다!',
    time: '1시간 전',
    read: false,
  },
  {
    id: '3',
    type: 'warning',
    title: '크레딧 부족 알림',
    message: '크레딧이 10개 남았습니다. 충전해주세요.',
    time: '2시간 전',
    read: true,
  },
];

export default function NotificationsScreen() {
  const renderNotification = ({ item }: { item: Notification }) => {
    const iconConfig = {
      success: { name: 'checkmark-circle', color: '#22c55e' },
      info: { name: 'information-circle', color: '#3b82f6' },
      warning: { name: 'warning', color: '#eab308' },
    };
    const icon = iconConfig[item.type];

    return (
      <TouchableOpacity
        style={[styles.notificationItem, !item.read && styles.notificationUnread]}
      >
        <View style={[styles.notificationIcon, { backgroundColor: icon.color + '20' }]}>
          <Ionicons name={icon.name as any} size={24} color={icon.color} />
        </View>
        <View style={styles.notificationContent}>
          <Text style={styles.notificationTitle}>{item.title}</Text>
          <Text style={styles.notificationMessage} numberOfLines={2}>
            {item.message}
          </Text>
          <Text style={styles.notificationTime}>{item.time}</Text>
        </View>
        {!item.read && <View style={styles.unreadDot} />}
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="notifications-off" size={64} color={colors.mutedForeground} />
      <Text style={styles.emptyTitle}>알림이 없습니다</Text>
      <Text style={styles.emptyDesc}>
        새로운 알림이 오면 여기에 표시됩니다
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={MOCK_NOTIFICATIONS}
        keyExtractor={(item) => item.id}
        renderItem={renderNotification}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmpty}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notificationUnread: {
    backgroundColor: colors.primary + '10',
    borderColor: colors.primary + '30',
  },
  notificationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 4,
  },
  notificationMessage: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginBottom: 8,
  },
  notificationTime: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.foreground,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
});
