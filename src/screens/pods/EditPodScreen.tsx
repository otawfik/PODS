import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import BannerArt from '../../components/BannerArt';
import BannerCropper from '../../components/BannerCropper';
import CategoryChip from '../../components/CategoryChip';
import ColorSwatches from '../../components/ColorSwatches';
import FormField from '../../components/FormField';
import FormHeader from '../../components/FormHeader';
import FormMessage from '../../components/FormMessage';
import PatternPicker from '../../components/PatternPicker';
import PhotoButtons from '../../components/PhotoButtons';
import PressableScale from '../../components/PressableScale';
import { Text } from '../../components/Typography';
import { POD_CATEGORIES } from '../../constants/categories';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { usePhotoUpload } from '../../hooks/usePhotoUpload';
import { BANNER_RATIO } from '../../services/photos';
import { getPod, updatePod } from '../../services/pods';
import { Pod, PodsStackParamList } from '../../types';
import { friendlyError } from '../../utils/friendlyError';
import { success } from '../../utils/haptics';

type Props = {
  navigation: NativeStackNavigationProp<PodsStackParamList, 'EditPod'>;
  route: RouteProp<PodsStackParamList, 'EditPod'>;
};

/** Admins change how their pod looks and reads. */
export default function EditPodScreen({ navigation, route }: Props) {
  const { podId } = route.params;
  const { colors } = useTheme();
  const [pod, setPod] = useState<Pod | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getPod(podId)
        .then((found) => {
          if (found) setPod(found);
          else setError('This pod is no longer available.');
        })
        .catch((err: unknown) => setError(friendlyError(err))),
    [podId],
  );
  useEffect(() => {
    void load();
  }, [load]);

  if (pod) return <Form navigation={navigation} pod={pod} reload={load} />;
  return (
    <View style={[s.wait, { backgroundColor: colors.background }]}>
      {error ? (
        <>
          <Text style={[s.waitText, { color: colors.text }]}>{error}</Text>
          <PressableScale
            onPress={() => {
              setError(null);
              void load();
            }}
            style={s.waitBtn}
          >
            <Text style={[s.waitAction, { color: colors.primary }]}>Try again</Text>
          </PressableScale>
          <PressableScale onPress={() => navigation.goBack()} style={s.waitBtn}>
            <Text style={[s.waitAction, { color: colors.subtext }]}>Close</Text>
          </PressableScale>
        </>
      ) : (
        <ActivityIndicator size="large" color={colors.primary} />
      )}
    </View>
  );
}

function Form({
  navigation,
  pod,
  reload,
}: Pick<Props, 'navigation'> & { pod: Pod; reload: () => Promise<void> }) {
  const { colors } = useTheme();
  const { userProfile } = useAuth();
  const [name, setName] = useState(pod.name);
  const [description, setDescription] = useState(pod.description);
  const [category, setCategory] = useState(pod.category);
  const [color, setColor] = useState(pod.bannerColor);
  const [pattern, setPattern] = useState(pod.bannerPattern);
  const [nameError, setNameError] = useState<string>();
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const photo = usePhotoUpload({ kind: 'banner', podId: pod.podId }, reload);

  const save = async () => {
    if (!name.trim()) return setNameError('Give your pod a name.');
    setSaving(true);
    setFormError('');
    try {
      await updatePod(pod.podId, userProfile?.uid ?? '', {
        name: name.trim(),
        description: description.trim(),
        category,
        bannerColor: color,
        bannerPattern: pattern,
      });
      void success();
      navigation.goBack();
    } catch (err: unknown) {
      setFormError(friendlyError(err));
      setSaving(false);
    }
  };

  const heading = [s.heading, { color: colors.text }];

  return (
    <SafeAreaView
      style={[s.screen, { backgroundColor: colors.background }]}
      edges={Platform.OS === 'ios' ? [] : ['top']}
    >
      <FormHeader
        title="Edit pod"
        onCancel={() => navigation.goBack()}
        onSave={save}
        saving={saving}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={60}
        style={s.flex}
      >
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <FormMessage message={formError} tone="error" />
          <BannerArt color={color} pattern={pattern} photo={pod.bannerPhoto} style={s.banner} />
          <PhotoButtons upload={photo} hasPhoto={!!pod.bannerPhoto} />
          {pod.bannerPhoto ? (
            <Text style={[s.note, { color: colors.subtext }]}>
              The photo covers the color and pattern. Remove it to see them.
            </Text>
          ) : null}
          <View>
            <Text style={heading}>Color</Text>
            <ColorSwatches noun="banner" value={color} onChange={setColor} />
          </View>
          <View>
            <Text style={heading}>Pattern</Text>
            <PatternPicker color={color} value={pattern} onChange={setPattern} />
          </View>
          <FormField
            label="Name"
            value={name}
            error={nameError}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            maxLength={50}
          />
          <FormField
            label="Description"
            value={description}
            onChangeText={setDescription}
            maxLength={200}
            multiline
          />
          <View>
            <Text style={heading}>Category</Text>
            <View style={s.chips}>
              {POD_CATEGORIES.map((cat) => (
                <CategoryChip
                  key={cat}
                  label={cat}
                  selected={category === cat}
                  onPress={() => setCategory(cat)}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <BannerCropper photo={photo.cropping} onCancel={photo.cancelCrop} onDone={photo.applyCrop} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  body: { padding: 16, paddingBottom: 60, gap: 20 },
  banner: { width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 14 },
  note: { fontSize: 13, marginTop: -8 },
  heading: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  waitText: { fontSize: 16, textAlign: 'center' },
  waitBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  waitAction: { fontSize: 16, fontWeight: '600' },
});
