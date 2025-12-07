import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Link, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/colors';
import { projectsApi, Project } from '@/lib/api';
import { useAuthStore } from '@/lib/store';

const { width } = Dimensions.get('window');
const colors = Colors.dark;

export default function HomeScreen() {
  const { user, isAuthenticated } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['projects', 'recent'],
    queryFn: () => projectsApi.list({ limit: 6 }),
    enabled: isAuthenticated,
  });

  const projects = data?.projects || [];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Welcome Section */}
      <View style={styles.welcomeSection}>
        <Text style={styles.welcomeText}>
          안녕하세요{user?.name ? `, ${user.name}` : ''}!
        </Text>
        <Text style={styles.welcomeSubtext}>
          웹툰을 시네마틱 영상으로 변환해보세요
        </Text>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => router.push('/(tabs)/create')}
        >
          <LinearGradient
            colors={['#7c3aed', '#a855f7']}
            style={styles.quickActionGradient}
          >
            <Ionicons name="add-circle" size={32} color="#fff" />
            <Text style={styles.quickActionTitle}>새 프로젝트</Text>
            <Text style={styles.quickActionDesc}>이미지를 업로드하세요</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => router.push('/(tabs)/projects')}
        >
          <View style={styles.quickActionSecondary}>
            <Ionicons name="folder" size={32} color={colors.primary} />
            <Text style={[styles.quickActionTitle, { color: colors.foreground }]}>
              내 프로젝트
            </Text>
            <Text style={styles.quickActionDesc}>
              {data?.pagination?.total || 0}개 프로젝트
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Recent Projects */}
      {projects.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>최근 프로젝트</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/projects')}>
              <Text style={styles.sectionLink}>모두 보기</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.projectsList}
          >
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Features */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>주요 기능</Text>
        <View style={styles.featuresList}>
          <FeatureCard
            icon="sparkles"
            title="AI 패널 분석"
            description="대사, 캐릭터, 감정을 자동 인식"
            color="#7c3aed"
          />
          <FeatureCard
            icon="mic"
            title="캐릭터 음성"
            description="각 캐릭터에 맞는 AI 음성"
            color="#ec4899"
          />
          <FeatureCard
            icon="musical-notes"
            title="자동 BGM"
            description="장면에 맞는 배경음악"
            color="#22c55e"
          />
          <FeatureCard
            icon="videocam"
            title="영상 생성"
            description="시네마틱 효과 적용"
            color="#f97316"
          />
        </View>
      </View>

      {/* Tips */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>시작하기 팁</Text>
        <View style={styles.tipCard}>
          <View style={styles.tipNumber}>
            <Text style={styles.tipNumberText}>1</Text>
          </View>
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>이미지 업로드</Text>
            <Text style={styles.tipDesc}>
              웹툰 패널 이미지들을 순서대로 업로드하세요
            </Text>
          </View>
        </View>
        <View style={styles.tipCard}>
          <View style={styles.tipNumber}>
            <Text style={styles.tipNumberText}>2</Text>
          </View>
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>AI 분석</Text>
            <Text style={styles.tipDesc}>
              AI가 대사와 캐릭터를 자동으로 분석합니다
            </Text>
          </View>
        </View>
        <View style={styles.tipCard}>
          <View style={styles.tipNumber}>
            <Text style={styles.tipNumberText}>3</Text>
          </View>
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>영상 생성</Text>
            <Text style={styles.tipDesc}>
              버튼 한 번으로 시네마틱 영상이 완성됩니다
            </Text>
          </View>
        </View>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const thumbnail = project.thumbnailUrl || project.panels?.[0]?.imageUrl;

  const statusColors: Record<string, string> = {
    DRAFT: '#6b7280',
    PROCESSING: '#eab308',
    READY: '#22c55e',
    PUBLISHED: '#3b82f6',
  };

  return (
    <TouchableOpacity
      style={styles.projectCard}
      onPress={() => router.push(`/project/${project.id}`)}
    >
      <View style={styles.projectThumbnail}>
        {thumbnail ? (
          <Image source={{ uri: thumbnail }} style={styles.projectImage} />
        ) : (
          <View style={styles.projectPlaceholder}>
            <Ionicons name="image" size={24} color={colors.mutedForeground} />
          </View>
        )}
        <View
          style={[
            styles.projectStatus,
            { backgroundColor: statusColors[project.status] || '#6b7280' },
          ]}
        />
      </View>
      <Text style={styles.projectTitle} numberOfLines={1}>
        {project.title}
      </Text>
      <Text style={styles.projectMeta}>
        {project._count?.panels || 0}개 패널
      </Text>
    </TouchableOpacity>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  color,
}: {
  icon: string;
  title: string;
  description: string;
  color: string;
}) {
  return (
    <View style={styles.featureCard}>
      <View style={[styles.featureIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureDesc}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  welcomeSection: {
    padding: 20,
    paddingTop: 10,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.foreground,
    marginBottom: 4,
  },
  welcomeSubtext: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  quickActionCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quickActionGradient: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  quickActionSecondary: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  quickActionDesc: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.foreground,
  },
  sectionLink: {
    fontSize: 14,
    color: colors.primary,
  },
  projectsList: {
    gap: 12,
    paddingRight: 20,
  },
  projectCard: {
    width: 140,
  },
  projectThumbnail: {
    width: 140,
    height: 180,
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
  projectStatus: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  projectTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.foreground,
    marginBottom: 2,
  },
  projectMeta: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  featuresList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  featureCard: {
    width: (width - 52) / 2,
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 4,
  },
  featureDesc: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 12,
  },
  tipNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.primary,
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 2,
  },
  tipDesc: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
});
