import 'react-native-reanimated';
import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import PuzzleScreen from './src/screens/PuzzleScreen';
import LoginScreen from './src/screens/LoginScreen';
import MainMenuScreen from './src/screens/MainMenuScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import { LevelProvider } from './src/context/LevelProvider';
import { AuthProvider, useAuth } from './src/context/AuthProvider';

function NavigationRoot() {
  const { user, isLoading } = useAuth();
  const [currentScreen, setCurrentScreen] = useState('MainMenu'); // MainMenu, Puzzle, Login, Leaderboard
  const [gameMode, setGameMode] = useState('random'); // random, daily

  const handleSelectDaily = () => {
    if (!user) {
      setCurrentScreen('Login');
    } else {
      setGameMode('daily');
      setCurrentScreen('Puzzle');
    }
  };

  const handleSelectRandom = () => {
    setGameMode('random');
    setCurrentScreen('Puzzle');
  };

  if (isLoading) return null; // or a splash screen

  return (
    <>
      <StatusBar style="dark" />
      {currentScreen === 'MainMenu' && (
        <MainMenuScreen
          onSelectDaily={handleSelectDaily}
          onSelectRandom={handleSelectRandom}
          onSelectLeaderboard={() => setCurrentScreen('Leaderboard')}
        />
      )}
      {currentScreen === 'Login' && (
        <LoginScreen
          onBack={() => setCurrentScreen('MainMenu')}
          onSuccess={() => {
            setGameMode('daily');
            setCurrentScreen('Puzzle');
          }}
        />
      )}
      {currentScreen === 'Puzzle' && (
        <LevelProvider mode={gameMode}>
          <PuzzleScreen onBack={() => setCurrentScreen('MainMenu')} mode={gameMode} />
        </LevelProvider>
      )}
      {currentScreen === 'Leaderboard' && (
        <LeaderboardScreen onBack={() => setCurrentScreen('MainMenu')} />
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationRoot />
    </AuthProvider>
  );
}
