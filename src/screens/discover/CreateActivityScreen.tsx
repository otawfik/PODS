import React, { useRef, useState } from 'react';
import {
  Alert, View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { ActivityCategory, ActivityLocation } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { ACTIVITY_CATEGORIES, PREDEFINED_TAGS } from '../../constants/categories';
import { useAuth } from '../../context/AuthContext';
import { createActivity, setActivityRepeat } from '../../services/activities';
import CategoryChip from '../../components/CategoryChip';
import LocationPicker from '../../components/LocationPicker';
import { Text, TextInput } from '../../components/Typography';
import FieldError from '../../components/FieldError';
import FormMessage from '../../components/FormMessage';
import { friendlyError } from '../../utils/friendlyError';
import { success } from '../../utils/haptics';
import WhenPicker from '../../components/WhenPicker';
import { addHours, defaultStart, timeLabel } from '../../utils/planTime';
import CloseButton from '../../components/CloseButton';
import { FONTS } from '../../constants/typography';

type AnyStackWithCreateActivity = { CreateActivity: { podId?: string }; [key: string]: object | undefined };
type Props = {
  navigation: NativeStackNavigationProp<AnyStackWithCreateActivity, 'CreateActivity'>;
  route: RouteProp<AnyStackWithCreateActivity, 'CreateActivity'>;
};

export default function CreateActivityScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { userProfile } = useAuth();
  const podId = route.params?.podId ?? '';
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Social');
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [start, setStart] = useState(() => defaultStart());
  const [repeats, setRepeats] = useState(false);
  const [startError, setStartError] = useState('');
  const [durationHours, setDurationHours] = useState(2);
  const [maxParticipants, setMaxParticipants] = useState(6);
  const [visibility, setVisibility] = useState<'pod' | 'university'>('pod');
  const [autoApprove, setAutoApprove] = useState(false);
  const [location, setLocation] = useState<ActivityLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [formError, setFormError] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const toggleTag = (tag: string) => setTags((p) => p.includes(tag) ? p.filter((t) => t !== tag) : [...p, tag]);
  const addCustomTag = () => { const t = customTag.trim(); if (t && !tags.includes(t)) { setTags((p) => [...p, t]); setCustomTag(''); } };

  const handleCreate = async () => {
    const missingTitle = !title.trim();
    setTitleError(missingTitle ? 'Give your activity a title.' : '');
    setFormError(!missingTitle && !podId ? 'Open a pod first, then post an activity from there.' : '');
    const passed = start.getTime() < Date.now();
    setStartError(passed ? 'That time has passed. Pick a later one.' : '');
    if (missingTitle || !podId || passed) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (!userProfile) return;
    setLoading(true);
    try {
      const pinned = location
        ? { ...location, name: location.name.trim() || location.address || 'Pinned location' }
        : null;
      const activityId = await createActivity({ podId, hostName: userProfile.displayName, title: title.trim(), category, tags, startTime: start.toISOString(), expiresAt: addHours(start, durationHours).toISOString(), maxParticipants, visibility, autoApprove, hostId: userProfile.uid, location: pinned }, userProfile.uid);
      if (repeats) {
        try {
          await setActivityRepeat(activityId, true);
        } catch (err: unknown) {
          // It's posted, so the form must not offer to post it again.
          console.warn('Could not set the activity to repeat', err);
          Alert.alert('Posted, but not repeating yet', 'Open the activity and turn on “Repeat every week” there.');
        }
      }
      void success();
      navigation.goBack();
    } catch (err: unknown) {
      setFormError(`Couldn't post your activity. ${friendlyError(err)}`);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
    finally { setLoading(false); }
  };

  const s = makeStyles(colors);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={s.navHeader}>
          <CloseButton onPress={() => navigation.goBack()} />
          <Text style={s.navTitle}>Create Activity</Text>
          <TouchableOpacity onPress={handleCreate} disabled={loading} accessibilityRole="button" style={s.headerAction}>
            {loading ? <ActivityIndicator color={colors.primary} /> : <Text style={s.postBtn}>Post</Text>}
          </TouchableOpacity>
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Post sits in the header, so the form's message goes at the top, not the foot. */}
          <FormMessage message={formError} tone="error" />
          <View style={s.field}>
            <Text style={s.label}>Activity Title *</Text>
            <TextInput style={[s.input, titleError ? s.inputError : null]} placeholder="e.g. Study group for Organic Chem" placeholderTextColor={colors.subtext}
              value={title} onChangeText={(v) => { setTitle(v); setTitleError(''); setFormError(''); }}
              maxLength={80} accessibilityLabel="Activity Title" />
            <FieldError message={titleError} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>Category *</Text>
            <View style={s.chipsRow}>
              {ACTIVITY_CATEGORIES.map((cat) => (
                <CategoryChip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
              ))}
            </View>
          </View>

          <View style={s.field}>
            <Text style={s.label}>Tags</Text>
            <View style={s.chipsRow}>
              {PREDEFINED_TAGS.slice(0, 8).map((tag) => (
                <TouchableOpacity key={tag} style={[s.tagChip, tags.includes(tag) && s.tagChipSelected]} onPress={() => toggleTag(tag)}>
                  <Text style={[s.tagChipText, tags.includes(tag) && s.tagChipTextSelected]}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={s.customTagRow}>
              <TextInput style={s.customTagInput} placeholder="Add custom tag..." placeholderTextColor={colors.subtext}
                value={customTag} onChangeText={setCustomTag} onSubmitEditing={addCustomTag} />
              <TouchableOpacity accessibilityRole="button" style={s.addTagBtn} onPress={addCustomTag} accessibilityLabel="Add tag">
                <Ionicons name="add" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.field}>
            <Text style={s.label}>Starts</Text>
            <WhenPicker value={start} onChange={(date) => { setStart(date); setStartError(''); }} />
            <FieldError message={startError} />
          </View>

          <View style={[s.switchRow, s.field]}>
            <View style={s.switchInfo}>
              <Text style={s.switchLabel}>Repeat every week</Text>
              <Text style={s.switchSub}>When this one ends, next week’s is posted for you</Text>
            </View>
            <Switch value={repeats} onValueChange={setRepeats} trackColor={{ true: colors.primary }} accessibilityLabel="Repeat every week" />
          </View>

          {[
            { label: 'Duration (hours)', val: durationHours, set: setDurationHours, min: 1, hint: `Ends ${timeLabel(addHours(start, durationHours))}` },
            { label: `Max Participants: ${maxParticipants}`, val: maxParticipants, set: setMaxParticipants, min: 2, max: 20 },
          ].map(({ label, val, set, min, max, hint }) => (
            <View key={label} style={s.field}>
              <Text style={s.label}>{label}</Text>
              <View style={s.stepperRow}>
                <TouchableOpacity accessibilityRole="button" style={s.stepBtn} onPress={() => set(Math.max(min, val - 1))} accessibilityLabel={`Decrease ${label}`}>
                  <Ionicons name="remove" size={20} color={colors.primary} />
                </TouchableOpacity>
                <Text style={s.stepValue}>{val}{label.includes('hours') ? 'h' : ''}</Text>
                <TouchableOpacity accessibilityRole="button" style={s.stepBtn} onPress={() => set(max ? Math.min(max, val + 1) : val + 1)} accessibilityLabel={`Increase ${label}`}>
                  <Ionicons name="add" size={20} color={colors.primary} />
                </TouchableOpacity>
                {hint && <Text style={s.stepHint}>{hint}</Text>}
              </View>
            </View>
          ))}

          <View style={s.field}>
            <Text style={s.label}>Location</Text>
            <Text style={s.fieldHint}>Optional — members see it on a map and can get directions.</Text>
            <LocationPicker value={location} onChange={setLocation} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>Visibility</Text>
            <View style={s.visibilityRow}>
              {(['pod', 'university'] as const).map((v) => (
                <TouchableOpacity key={v} style={[s.visBtn, visibility === v && s.visBtnSelected]} onPress={() => setVisibility(v)}>
                  <Text style={[s.visBtnText, visibility === v && s.visBtnTextSelected]}>
                    {v === 'pod' ? '🔒 Pod Only' : '🏫 University-Wide'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.switchRow}>
            <View style={s.switchInfo}>
              <Text style={s.switchLabel}>Auto-Approve</Text>
              <Text style={s.switchSub}>Skip join requests for pod members</Text>
            </View>
            <Switch value={autoApprove} onValueChange={setAutoApprove} trackColor={{ true: colors.primary }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  headerAction: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: c.background },
  navHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border },
  navTitle: { fontFamily: FONTS.display, fontSize: 17, fontWeight: '700', color: c.text },
  postBtn: { fontSize: 17, fontWeight: '700', color: c.primary },
  scroll: { padding: 20, paddingBottom: 60 },
  field: { marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 10 },
  fieldHint: { fontSize: 12, color: c.subtext, marginTop: -6, marginBottom: 10 },
  input: { backgroundColor: c.inputBackground, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, color: c.text, borderWidth: 1.5, borderColor: c.inputBorder },
  inputError: { borderColor: c.danger },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  tagChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4, borderWidth: 1.5, borderColor: c.border, marginRight: 8, marginBottom: 8 },
  tagChipSelected: { backgroundColor: c.primary, borderColor: c.primary },
  tagChipText: { fontSize: 12, color: c.subtext, fontWeight: '500' },
  tagChipTextSelected: { color: c.onPrimary },
  customTagRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  customTagInput: { flex: 1, backgroundColor: c.inputBackground, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: c.text, borderWidth: 1.5, borderColor: c.inputBorder, marginRight: 8 },
  addTagBtn: { width: 40, height: 40, borderRadius: 6, backgroundColor: c.primaryGlow, alignItems: 'center', justifyContent: 'center' },
  stepperRow: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: 40, height: 40, borderRadius: 6, backgroundColor: c.primaryGlow, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 18, fontWeight: '700', color: c.text, marginHorizontal: 20, minWidth: 40, textAlign: 'center' },
  stepHint: { fontSize: 13, color: c.subtext, marginLeft: 12 },
  visibilityRow: { flexDirection: 'row', gap: 12 },
  visBtn: { flex: 1, paddingVertical: 12, borderRadius: 6, alignItems: 'center', backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border },
  visBtnSelected: { backgroundColor: c.primary, borderColor: c.primary },
  visBtnText: { fontSize: 14, fontWeight: '600', color: c.subtext },
  visBtnTextSelected: { color: c.onPrimary },
  switchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 6, padding: 16 },
  switchInfo: { flex: 1 },
  switchLabel: { fontSize: 15, fontWeight: '600', color: c.text },
  switchSub: { fontSize: 12, color: c.subtext, marginTop: 2 },
});
