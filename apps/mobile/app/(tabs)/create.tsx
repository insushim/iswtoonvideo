import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, GenreColors } from '@/constants/colors';
import { projectsApi, panelsApi } from '@/lib/api';

const colors = Colors.dark;

const GENRES = [
  { value: 'ROMANCE', label: '로맨스', icon: '💕' },
  { value: 'ACTION', label: '액션', icon: '🔥' },
  { value: 'HORROR', label: '공포', icon: '👻' },
  { value: 'COMEDY', label: '코미디', icon: '🤣' },
  { value: 'DRAMA', label: '드라마', icon: '🎭' },
  { value: 'FANTASY', label: '판타지', icon: '✨' },
  { value: 'THRILLER', label: '스릴러', icon: '🔪' },
  { value: 'SLICE_OF_LIFE', label: '일상', icon: '☕' },
];

interface SelectedImage {
  uri: string;
  name: string;
  type: string;
}

export default function CreateScreen() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'info' | 'images'>('info');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('DRAMA');
  const [images, setImages] = useState<SelectedImage[]>([]);

  const createMutation = useMutation({
    mutationFn: async () => {
      // 1. Create project
      const project = await projectsApi.create({
        title,
        description,
        genre,
      });

      // 2. Upload images
      for (const image of images) {
        await panelsApi.upload(project.id, image);
      }

      return project;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      Alert.alert('성공', '프로젝트가 생성되었습니다.', [
        {
          text: '확인',
          onPress: () => router.replace(`/project/${project.id}`),
        },
      ]);
    },
    onError: (error) => {
      Alert.alert('오류', error instanceof Error ? error.message : '프로젝트 생성에 실패했습니다.');
    },
  });

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '이미지를 선택하려면 갤러리 접근 권한이 필요합니다.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.9,
    });

    if (!result.canceled) {
      const newImages = result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.fileName || `image_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      }));
      setImages((prev) => [...prev, ...newImages]);
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = () => {
    if (!title.trim()) {
      Alert.alert('알림', '프로젝트 제목을 입력해주세요.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Steps */}
      <View style={styles.stepsContainer}>
        <View style={styles.step}>
          <View
            style={[
              styles.stepCircle,
              step === 'info' && styles.stepCircleActive,
            ]}
          >
            <Text style={styles.stepNumber}>1</Text>
          </View>
          <Text style={[styles.stepLabel, step === 'info' && styles.stepLabelActive]}>
            프로젝트 정보
          </Text>
        </View>
        <View style={styles.stepLine} />
        <View style={styles.step}>
          <View
            style={[
              styles.stepCircle,
              step === 'images' && styles.stepCircleActive,
            ]}
          >
            <Text style={styles.stepNumber}>2</Text>
          </View>
          <Text style={[styles.stepLabel, step === 'images' && styles.stepLabelActive]}>
            이미지 업로드
          </Text>
        </View>
      </View>

      {step === 'info' ? (
        <View style={styles.content}>
          {/* Title */}
          <View style={styles.field}>
            <Text style={styles.label}>프로젝트 제목 *</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="예: 나의 첫 번째 웹툰"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          {/* Description */}
          <View style={styles.field}>
            <Text style={styles.label}>설명</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="프로젝트에 대한 간단한 설명"
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Genre */}
          <View style={styles.field}>
            <Text style={styles.label}>장르</Text>
            <View style={styles.genreGrid}>
              {GENRES.map((g) => (
                <TouchableOpacity
                  key={g.value}
                  style={[
                    styles.genreItem,
                    genre === g.value && styles.genreItemActive,
                    {
                      borderColor:
                        genre === g.value
                          ? GenreColors[g.value]
                          : colors.border,
                    },
                  ]}
                  onPress={() => setGenre(g.value)}
                >
                  <Text style={styles.genreIcon}>{g.icon}</Text>
                  <Text
                    style={[
                      styles.genreLabel,
                      genre === g.value && { color: GenreColors[g.value] },
                    ]}
                  >
                    {g.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Next Button */}
          <TouchableOpacity
            style={[styles.button, !title.trim() && styles.buttonDisabled]}
            onPress={() => setStep('images')}
            disabled={!title.trim()}
          >
            <Text style={styles.buttonText}>다음</Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.content}>
          {/* Image Upload */}
          <TouchableOpacity style={styles.uploadArea} onPress={pickImages}>
            <Ionicons name="cloud-upload" size={48} color={colors.mutedForeground} />
            <Text style={styles.uploadTitle}>이미지 선택</Text>
            <Text style={styles.uploadDesc}>탭하여 갤러리에서 이미지를 선택하세요</Text>
          </TouchableOpacity>

          {/* Selected Images */}
          {images.length > 0 && (
            <View style={styles.imagesSection}>
              <View style={styles.imagesSectionHeader}>
                <Text style={styles.imagesSectionTitle}>
                  선택한 이미지 ({images.length})
                </Text>
                <TouchableOpacity onPress={() => setImages([])}>
                  <Text style={styles.clearButton}>전체 삭제</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imagesList}
              >
                {images.map((image, index) => (
                  <View key={index} style={styles.imageItem}>
                    <Image source={{ uri: image.uri }} style={styles.imagePreview} />
                    <TouchableOpacity
                      style={styles.imageRemove}
                      onPress={() => removeImage(index)}
                    >
                      <Ionicons name="close" size={16} color="#fff" />
                    </TouchableOpacity>
                    <View style={styles.imageNumber}>
                      <Text style={styles.imageNumberText}>{index + 1}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setStep('info')}
            >
              <Ionicons name="arrow-back" size={20} color={colors.foreground} />
              <Text style={styles.backButtonText}>이전</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.createButton,
                createMutation.isPending && styles.buttonDisabled,
              ]}
              onPress={handleCreate}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={20} color="#fff" />
                  <Text style={styles.createButtonText}>프로젝트 생성</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.hint}>
            * 이미지 없이 생성 후 나중에 추가할 수도 있습니다
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stepsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  step: {
    alignItems: 'center',
    gap: 8,
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: colors.primary,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  stepLabel: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  stepLabelActive: {
    color: colors.foreground,
    fontWeight: '500',
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: colors.border,
  },
  content: {
    padding: 20,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.muted,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.foreground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  genreItem: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  genreItemActive: {
    backgroundColor: colors.primary + '20',
  },
  genreIcon: {
    fontSize: 24,
  },
  genreLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.mutedForeground,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  uploadArea: {
    backgroundColor: colors.muted,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.foreground,
  },
  uploadDesc: {
    fontSize: 14,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  imagesSection: {
    marginTop: 24,
  },
  imagesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  imagesSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  clearButton: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  imagesList: {
    gap: 12,
  },
  imageItem: {
    width: 100,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  imageRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageNumber: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  imageNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  backButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.muted,
    paddingVertical: 16,
    borderRadius: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.foreground,
  },
  createButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  hint: {
    fontSize: 12,
    color: colors.mutedForeground,
    textAlign: 'center',
    marginTop: 16,
  },
});
