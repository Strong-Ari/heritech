import { Redirect } from 'expo-router';
import { useApp } from '@/store/app';

export default function Index() {
  const unlocked = useApp((s) => s.unlocked);
  return <Redirect href={unlocked ? '/accueil' : '/login'} />;
}
