import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { color, font, radius, shadow, space, touch, type } from '@/theme/tokens';
import { useLayout } from '@/theme/layout';

/* ---------- Text ---------- */

export function T({ children, style, kind = 'body', numberOfLines }: { children: React.ReactNode; style?: StyleProp<TextStyle>; kind?: keyof typeof textStyles; numberOfLines?: number }) {
  return (
    <Text style={[textStyles[kind], style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export const textStyles = StyleSheet.create({
  hero: { fontFamily: font.display, fontSize: type.hero, color: color.ink, letterSpacing: -0.5, lineHeight: 42 },
  title: { fontFamily: font.display, fontSize: type.title, color: color.ink, letterSpacing: -0.3, lineHeight: 31 },
  heading: { fontFamily: font.display, fontSize: 17, color: color.lea, lineHeight: 24 },
  body: { fontFamily: font.body, fontSize: type.body, color: color.ink, lineHeight: 26 },
  strong: { fontFamily: font.semibold, fontSize: type.body, color: color.ink, lineHeight: 26 },
  soft: { fontFamily: font.body, fontSize: type.small, color: color.inkSoft, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: type.label, color: color.inkSoft, lineHeight: 20 },
  en: { fontFamily: font.body, fontSize: 14, color: color.inkMute, lineHeight: 18 },
  numeral: { fontFamily: font.display, fontSize: type.numeral, color: color.ink, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  mono: { fontFamily: font.semibold, fontSize: type.body, color: color.ink, fontVariant: ['tabular-nums'] },
});

/* ---------- Buttons ---------- */

type BtnKind = 'primary' | 'secondary' | 'quiet' | 'danger' | 'blue' | 'night';

export function Button({ label, onPress, kind = 'primary', icon, disabled, loading, style, size = 'm' }: { label: string; onPress?: () => void; kind?: BtnKind; icon?: React.ReactNode; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; size?: 'm' | 'l' }) {
  const s = btn[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        btn.base,
        size === 'l' && { minHeight: touch.large, paddingHorizontal: space.xl },
        s.box,
        pressed && s.pressed,
        (disabled || loading) && btn.disabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={s.text.color as string} /> : icon}
      <Text style={[btn.text, size === 'l' && { fontSize: 18 }, s.text]}>{label}</Text>
    </Pressable>
  );
}

const btn = {
  base: { minHeight: touch.min, borderRadius: radius.input, paddingHorizontal: space.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s } as ViewStyle,
  text: { fontFamily: font.bold, fontSize: 17 } as TextStyle,
  disabled: { opacity: 0.45 } as ViewStyle,
  primary: { box: { backgroundColor: color.lea }, pressed: { backgroundColor: color.leaDeep }, text: { color: color.paper } },
  secondary: { box: { backgroundColor: color.paper, borderWidth: 1.5, borderColor: color.ruleStrong }, pressed: { backgroundColor: color.ground }, text: { color: color.lea } },
  quiet: { box: { backgroundColor: 'transparent' }, pressed: { backgroundColor: color.ground }, text: { color: color.lea } },
  danger: { box: { backgroundColor: color.paper, borderWidth: 2, borderColor: color.laterite }, pressed: { backgroundColor: color.lateriteTint }, text: { color: color.laterite } },
  blue: { box: { backgroundColor: color.lea }, pressed: { backgroundColor: color.leaDeep }, text: { color: color.paper } },
  night: { box: { backgroundColor: color.night }, pressed: { backgroundColor: color.nightSoft }, text: { color: color.paper } },
} as Record<string, any>;

/* ---------- Field wrappers ---------- */

export function FieldLabel({ fr, en, required, showEn = true }: { fr: string; en?: string; required?: boolean; showEn?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s, marginBottom: space.s, flexWrap: 'wrap' }}>
      <T kind="label" style={{ color: color.ink }}>
        {fr}
        {required ? <Text style={{ color: color.laterite }}> *</Text> : null}
      </T>
      {en && showEn ? <T kind="en">{en}</T> : null}
    </View>
  );
}

export function TextField({ value, onChangeText, placeholder, multiline, keyboardType, style, secure, autoCapitalize }: { value: string; onChangeText: (v: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; style?: StyleProp<TextStyle>; secure?: boolean; autoCapitalize?: 'none' | 'sentences' }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={color.inkMute}
      multiline={multiline}
      keyboardType={keyboardType}
      secureTextEntry={secure}
      autoCapitalize={autoCapitalize}
      autoCorrect={secure || autoCapitalize === 'none' ? false : undefined}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={[
        {
          minHeight: multiline ? 110 : touch.min,
          borderWidth: 2,
          borderColor: focus ? color.lea : color.rule,
          borderRadius: radius.input,
          backgroundColor: color.paper,
          paddingHorizontal: space.m,
          paddingVertical: multiline ? space.m : 0,
          fontFamily: font.medium,
          fontSize: type.body,
          color: color.ink,
          textAlignVertical: multiline ? 'top' : 'center',
        },
        style,
      ]}
    />
  );
}

/** Number input with large steppers: works with gloves, no keyboard needed for common values. */
export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, unit, decimals = 0 }: { value: number | null; onChange: (v: number | null) => void; step?: number; min?: number; max?: number; unit?: string; decimals?: number }) {
  const show = (v: number | null) => (v == null ? '' : v.toFixed(decimals).replace('.', ','));
  const [text, setText] = React.useState(show(value));
  React.useEffect(() => {
    setText(show(value));
  }, [value, decimals]);
  const bump = (d: number) => {
    const v = Math.min(max, Math.max(min, Number(((value ?? 0) + d).toFixed(decimals))));
    Haptics.selectionAsync().catch(() => {});
    onChange(v);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: space.s }}>
      <StepBtn label="−" onPress={() => bump(-step)} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: color.rule, borderRadius: radius.input, backgroundColor: color.paper, paddingHorizontal: space.m }}>
        <TextInput
          value={text}
          keyboardType="decimal-pad"
          onChangeText={(t) => {
            setText(t);
            const n = parseFloat(t.replace(',', '.'));
            onChange(Number.isFinite(n) ? n : null);
          }}
          style={{ flex: 1, minWidth: 0, width: '100%', fontFamily: font.bold, fontSize: 24, color: color.ink, minHeight: touch.min, fontVariant: ['tabular-nums'] }}
          placeholder="0"
          placeholderTextColor={color.inkMute}
        />
        {unit ? <T kind="soft">{unit}</T> : null}
      </View>
      <StepBtn label="+" onPress={() => bump(step)} />
    </View>
  );
}

function StepBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label === '+' ? 'Augmenter' : 'Diminuer'} onPress={onPress} style={({ pressed }) => ({ width: touch.min + 8, minHeight: touch.min, borderRadius: radius.input, backgroundColor: pressed ? color.lea : color.leaTint, alignItems: 'center', justifyContent: 'center' })}>
      {({ pressed }) => <Text style={{ fontFamily: font.bold, fontSize: 30, color: pressed ? color.paper : color.lea, marginTop: -2 }}>{label}</Text>}
    </Pressable>
  );
}

/* ---------- Choice tiles (code lists) ---------- */

export function Choices({ items, value, onChange, columns = 3, swatches }: { items: { code: string; fr: string; en?: string; swatch?: string }[]; value: string; onChange: (code: string) => void; columns?: number; swatches?: boolean }) {
  const L = useLayout();
  const cols = L.cols(columns, items.length === 3 ? 3 : 2);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.xs }}>
      {items.map((it) => {
        const on = it.code === value;
        return (
          <View key={it.code} style={{ width: `${100 / cols}%`, padding: space.xs }}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${it.fr} (${it.code})`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onChange(on ? '' : it.code);
              }}
              style={({ pressed }) => ({
                minHeight: touch.min + 8,
                borderRadius: radius.input,
                borderWidth: 1.5,
                borderColor: on ? color.lea : color.rule,
                backgroundColor: on ? color.lea : pressed ? color.leaTint : color.paper,
                paddingHorizontal: space.m,
                paddingVertical: space.s,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.m,
              })}
            >
              {swatches && it.swatch ? <View style={{ width: 30, height: 30, borderRadius: 4, backgroundColor: it.swatch, borderWidth: on ? 2 : 1, borderColor: on ? color.paper : 'rgba(0,0,0,0.18)' }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? color.paper : color.ink, letterSpacing: 0.3 }}>{it.code}</Text>
                <Text style={{ fontFamily: font.medium, fontSize: 15, color: on ? color.paper : color.inkSoft, marginTop: 2 }} numberOfLines={2}>
                  {it.fr}
                </Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onChange(!value);
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: touch.min, paddingVertical: space.s }}
    >
      <View style={{ width: 32, height: 32, borderRadius: radius.input, borderWidth: 2, borderColor: value ? color.lea : color.ruleStrong, backgroundColor: value ? color.lea : color.paper, alignItems: 'center', justifyContent: 'center' }}>
        {value ? <Check size={20} color={color.paper} strokeWidth={3} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T kind="strong">{label}</T>
        {hint ? <T kind="soft">{hint}</T> : null}
      </View>
    </Pressable>
  );
}

/* ---------- Layout ---------- */

export function Section({ children, style, title }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; title?: string }) {
  const L = useLayout();
  return (
    <View style={[{ backgroundColor: color.paper, borderRadius: radius.sheet, padding: L.compact ? space.l : space.xl, gap: space.m }, shadow.card, style]}>
      {title ? <Text style={{ fontFamily: font.display, fontSize: L.compact ? 16 : 18, color: color.lea, marginBottom: space.xs }}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: color.rule }, style]} />;
}

export function KV({ k, v, en, strong }: { k: string; v: React.ReactNode; en?: string; strong?: boolean }) {
  const L = useLayout();
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.rule, gap: space.l }}>
      <View style={{ width: L.compact ? '46%' : '40%' }}>
        <T kind="soft">{k}</T>
        {en ? <T kind="en">{en}</T> : null}
      </View>
      <View style={{ flex: 1 }}>{typeof v === 'string' || typeof v === 'number' ? <T kind={strong ? 'strong' : 'body'}>{v}</T> : v}</View>
    </View>
  );
}

export function Notice({ tone, text }: { tone: 'warn' | 'ok' | 'info'; text: string }) {
  const map = { warn: [color.lateriteTint, color.laterite, CircleAlert], ok: [color.forestTint, color.forest, CircleCheck], info: [color.leaTint, color.lea, Info] } as const;
  const [bg, fg, Icon] = map[tone];
  return (
    <View style={{ flexDirection: 'row', gap: space.m, backgroundColor: bg, borderRadius: radius.block, padding: space.l, borderLeftWidth: 4, borderLeftColor: fg }}>
      <Icon size={22} color={fg} />
      <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 16, color: color.ink, lineHeight: 23 }}>{text}</Text>
    </View>
  );
}

