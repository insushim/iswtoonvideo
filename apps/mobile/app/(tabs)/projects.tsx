import { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { projectsApi, Project } from '@/lib/api';

const colors = Colors.dark;

const STATUS_FILTERS = [
  { value: '', label: '전체' },
  { value: 'DRAFT', label: '초안' },
  { value: 'PROCESSING', label: '처리 중' },
  { value: 'READY', label: '완료' },
  { value: 'PUBLISHED', label: '게시됨' },
];

export default function ProjectsScreen() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['projects', { page, status: statusFilter }],
    queryFn: () => projectsApi.list({ page, limit: 20, status: statusFilter || undefined }),
  });

  const projects = data?.projects || [];
  const pagination = data?.pagination;

  const handleLoadMore = () => {
    if (pagination && page < pagination.totalPages) {
      setPage((p) => p + 1);
    }
  };

  const renderProject = ({ item }: { item: Project }) => (
    <ProjectCard project={item} />
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="folder-open" size={64} color={colors.mutedForeground} />
      <Text style={styles.emptyTitle}>프로젝트가 없습니다</Text>
      <Text style={styles.emptyDesc}>
        새 프로젝트를 만들어 웹툰 영상화를 시작해보세요
      </Text>
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => router.push('/(tabs)/create')}
      >
        <Ionicons name="add" size={20} color="#fff" />
        <Text style={styles.createButtonText}>새 프로젝트</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Status Filters */}
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          data={STATUS_FILTERS}
          keyExtractor={(item) => item.value}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                statusFilter === item.value && styles.filterChipActive,
              ]}
              onPress={() => {
                setStatusFilter(item.value);
                setPage(1);
              }}
            >
              <Text
                style={[
                  styles.filterChipText,
                  statusFilter === item.value && styles.filterChipTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Projects List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(item) => item.id}
          renderItem={renderProject}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            pagination && page < pagination.totalPages ? (
              <ActivityIndicator style={styles.footerLoader} color={colors.primary} />
            ) : null
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/(tabs)/create')}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const thumbnail = project.thumbnailUrl || project.panels?.[0]?.imageUrl;

  const statusConfig: Record<string, { label: string; color: string }> = {
    DRAFT: { label: '초안', color: '#6b7280' },
    PROCESSING: { label: '처리 중', color: '#eab308' },
    READY: { label: '완료', color: '#22c55e' },
    PUBLISHED: { label: '게시됨', color: '#3b82f6' },
    ARCHIVED: { label: '보관됨', color: '#6b7280' },
  };

  const status = statusConfig[project.status] || statusConfig.DRAFT;

  return (
    <TouchableOpacity
      style={styles.projectCard}
      onPress={() => router.push(`/project/${project.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.projectThumbnail}>
        {thumbnail ? (
          <Image source={{ uri: thumbnail }} style={styles.projectImage} />
        ) : (
          <View style={styles.projectPlaceholder}>
            <Ionicons name="image" size={32} color={colors.mutedForeground} />
          </View>
        )}
        <View style={styles.projectOverlay}>
          <View
            style={[styles.statusBadge, { backgroundColor: status.color }]}
          >
            <Text style={styles.statusText}>{status.label}</Text>
          </View>
        </View>
        {project.duration && (
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>
              {formatDuration(project.duration)}
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.projectTitle} numberOfLines={1}>
        {project.title}
      </Text>
      <View style={styles.projectMeta}>
        <Ionicons name="images" size={12} color={colors.mutedForeground} />
        <Text style={styles.projectMetaText}>
          {project._count?.panels || 0}개 패널
        </Text>
        <Text style={styles.projectMetaText}>•</Text>
        <Text style={styles.projectMetaText}>
          {new Date(project.updatedAt).toLocaleDateString('ko-KR')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  filterContainer: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterList: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.muted,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.mutedForeground,
  },
  filterChipTextActive: {
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 16,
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
    marginBottom: 24,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderRadius: 12,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  projectCard: {
    width: '48%',
  },
  projectThumbnail: {
    aspectRatio: 3 / 4,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.muted,
    marginBottom: 8,
  },
  projectImage: {
    width: '100%',
    height: '100%',
  },
  projectPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 8,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#fff',
  },
  projectTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 4,
  },
  projectMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  projectMetaText: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  footerLoader: {
    marginTop: 20,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
