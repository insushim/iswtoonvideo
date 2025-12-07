import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { Colors, GenreColors } from '@/constants/colors';
import { projectsApi, panelsApi, Project, Panel } from '@/lib/api';

const { width } = Dimensions.get('window');
const colors = Colors.dark;

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ['project', id],
    queryFn: () => projectsApi.get(id),
  });

  const analyzeMutation = useMutation({
    mutationFn: (panelId: string) => panelsApi.analyze(id, panelId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', id] });
      Alert.alert('완료', '패널 분석이 완료되었습니다.');
    },
    onError: (error) => {
      Alert.alert('오류', error instanceof Error ? error.message : '분석에 실패했습니다.');
    },
  });

  const generateMutation = useMutation({
    mutationFn: () => projectsApi.generate(id, { quality: 'standard', resolution: '1080p' }),
    onSuccess: () => {
      setIsGenerating(true);
      Alert.alert('시작됨', '영상 생성이 시작되었습니다. 완료되면 알림을 받으실 수 있습니다.');
    },
    onError: (error) => {
      Alert.alert('오류', error instanceof Error ? error.message : '영상 생성에 실패했습니다.');
    },
  });

  const selectedPanel = project?.panels?.find((p) => p.id === selectedPanelId);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={64} color={colors.mutedForeground} />
        <Text style={styles.errorText}>프로젝트를 찾을 수 없습니다</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>돌아가기</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusConfig: Record<string, { label: string; color: string }> = {
    DRAFT: { label: '초안', color: '#6b7280' },
    PROCESSING: { label: '처리 중', color: '#eab308' },
    READY: { label: '완료', color: '#22c55e' },
    PUBLISHED: { label: '게시됨', color: '#3b82f6' },
  };
  const status = statusConfig[project.status] || statusConfig.DRAFT;

  return (
    <>
      <Stack.Screen
        options={{
          title: project.title,
          headerRight: () => (
            <TouchableOpacity
              onPress={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || project.panels.length === 0}
              style={{ opacity: project.panels.length === 0 ? 0.5 : 1 }}
            >
              {generateMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="videocam" size={24} color={colors.primary} />
              )}
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Video Preview */}
        {project.videoUrl ? (
          <View style={styles.videoContainer}>
            <Video
              source={{ uri: project.videoUrl }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
            />
          </View>
        ) : (
          <View style={styles.videoPlaceholder}>
            <Ionicons name="videocam" size={48} color={colors.mutedForeground} />
            <Text style={styles.videoPlaceholderText}>
              영상을 생성하면 여기에 표시됩니다
            </Text>
          </View>
        )}

        {/* Project Info */}
        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <View style={[styles.badge, { backgroundColor: status.color }]}>
              <Text style={styles.badgeText}>{status.label}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: GenreColors[project.genre] || colors.muted }]}>
              <Text style={styles.badgeText}>{project.genre}</Text>
            </View>
          </View>
          <Text style={styles.projectTitle}>{project.title}</Text>
          {project.description && (
            <Text style={styles.projectDesc}>{project.description}</Text>
          )}
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Ionicons name="images" size={16} color={colors.mutedForeground} />
              <Text style={styles.statText}>{project._count?.panels || 0} 패널</Text>
            </View>
            <View style={styles.stat}>
              <Ionicons name="people" size={16} color={colors.mutedForeground} />
              <Text style={styles.statText}>{project._count?.characters || 0} 캐릭터</Text>
            </View>
            {project.duration && (
              <View style={styles.stat}>
                <Ionicons name="time" size={16} color={colors.mutedForeground} />
                <Text style={styles.statText}>
                  {Math.floor(project.duration / 60)}:{(project.duration % 60).toString().padStart(2, '0')}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => generateMutation.mutate()}
            disabled={generateMutation.isPending || project.panels.length === 0}
          >
            <Ionicons name="sparkles" size={20} color="#fff" />
            <Text style={styles.actionButtonText}>영상 생성</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButtonSecondary}>
            <Ionicons name="share-social" size={20} color={colors.foreground} />
            <Text style={styles.actionButtonSecondaryText}>공유</Text>
          </TouchableOpacity>
        </View>

        {/* Panels */}
        <View style={styles.panelsSection}>
          <Text style={styles.sectionTitle}>패널 ({project.panels.length})</Text>

          {project.panels.length === 0 ? (
            <View style={styles.emptyPanels}>
              <Ionicons name="images" size={48} color={colors.mutedForeground} />
              <Text style={styles.emptyPanelsText}>아직 패널이 없습니다</Text>
              <TouchableOpacity
                style={styles.uploadButton}
                onPress={() => router.push('/(tabs)/create')}
              >
                <Text style={styles.uploadButtonText}>이미지 업로드</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.panelsList}
            >
              {project.panels.map((panel, index) => (
                <TouchableOpacity
                  key={panel.id}
                  style={[
                    styles.panelCard,
                    selectedPanelId === panel.id && styles.panelCardSelected,
                  ]}
                  onPress={() => setSelectedPanelId(panel.id)}
                >
                  <Image source={{ uri: panel.imageUrl }} style={styles.panelImage} />
                  <View style={styles.panelOverlay}>
                    <View style={styles.panelNumber}>
                      <Text style={styles.panelNumberText}>{index + 1}</Text>
                    </View>
                    {!panel.analysisData && (
                      <View style={styles.analyzeNeeded}>
                        <Ionicons name="sparkles" size={12} color="#fff" />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Selected Panel Details */}
        {selectedPanel && (
          <View style={styles.panelDetails}>
            <View style={styles.panelDetailsHeader}>
              <Text style={styles.sectionTitle}>패널 상세</Text>
              <TouchableOpacity
                onPress={() => setSelectedPanelId(null)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Image source={{ uri: selectedPanel.imageUrl }} style={styles.panelDetailImage} />

            <View style={styles.panelActions}>
              <TouchableOpacity
                style={styles.panelActionButton}
                onPress={() => analyzeMutation.mutate(selectedPanel.id)}
                disabled={analyzeMutation.isPending}
              >
                {analyzeMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="sparkles" size={20} color={colors.primary} />
                )}
                <Text style={styles.panelActionText}>AI 분석</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.panelActionButton}>
                <Ionicons name="expand" size={20} color={colors.primary} />
                <Text style={styles.panelActionText}>16:9 확장</Text>
              </TouchableOpacity>
            </View>

            {/* Dialogues */}
            {selectedPanel.dialogues.length > 0 && (
              <View style={styles.dialoguesSection}>
                <Text style={styles.dialoguesTitle}>
                  대사 ({selectedPanel.dialogues.length})
                </Text>
                {selectedPanel.dialogues.map((dialogue, index) => (
                  <View key={dialogue.id} style={styles.dialogueItem}>
                    <View
                      style={[
                        styles.dialogueAvatar,
                        { backgroundColor: dialogue.character?.color || colors.primary },
                      ]}
                    >
                      <Text style={styles.dialogueAvatarText}>
                        {dialogue.character?.name?.charAt(0) || index + 1}
                      </Text>
                    </View>
                    <View style={styles.dialogueContent}>
                      <Text style={styles.dialogueSpeaker}>
                        {dialogue.character?.name || `화자 ${index + 1}`}
                      </Text>
                      <Text style={styles.dialogueText}>{dialogue.text}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 40,
  },
  errorText: {
    fontSize: 16,
    color: colors.mutedForeground,
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderRadius: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  videoContainer: {
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  videoPlaceholder: {
    aspectRatio: 16 / 9,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  videoPlaceholderText: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  infoSection: {
    padding: 20,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  projectTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.foreground,
  },
  projectDesc: {
    fontSize: 14,
    color: colors.mutedForeground,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  actionsSection: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: colors.primary,
    borderRadius: 12,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  actionButtonSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: colors.muted,
    borderRadius: 12,
  },
  actionButtonSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.foreground,
  },
  panelsSection: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.foreground,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  emptyPanels: {
    alignItems: 'center',
    padding: 40,
    gap: 12,
  },
  emptyPanelsText: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  uploadButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: 8,
  },
  uploadButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  panelsList: {
    paddingHorizontal: 20,
    gap: 12,
  },
  panelCard: {
    width: 100,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  panelCardSelected: {
    borderColor: colors.primary,
  },
  panelImage: {
    width: '100%',
    height: '100%',
  },
  panelOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 6,
  },
  panelNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  analyzeNeeded: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelDetails: {
    marginTop: 24,
    padding: 20,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  panelDetailsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  closeButton: {
    padding: 4,
  },
  panelDetailImage: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  panelActions: {
    flexDirection: 'row',
    gap: 12,
  },
  panelActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: colors.primary + '20',
    borderRadius: 12,
  },
  panelActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  dialoguesSection: {
    marginTop: 20,
  },
  dialoguesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 12,
  },
  dialogueItem: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    backgroundColor: colors.muted,
    borderRadius: 12,
    marginBottom: 8,
  },
  dialogueAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogueAvatarText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  dialogueContent: {
    flex: 1,
  },
  dialogueSpeaker: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 4,
  },
  dialogueText: {
    fontSize: 14,
    color: colors.mutedForeground,
    lineHeight: 20,
  },
});
