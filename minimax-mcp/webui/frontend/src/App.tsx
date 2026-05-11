import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Settings from "@/pages/Settings";
import Chat from "@/pages/Chat";
import TTS from "@/pages/TTS";
import Image from "@/pages/Image";
import Video from "@/pages/Video";
import Music from "@/pages/Music";
import TtsAsync from "@/pages/TtsAsync";
import VideoAgent from "@/pages/VideoAgent";
import VoicesLayout from "@/pages/voices/VoicesLayout";
import VoiceListPage from "@/pages/voices/VoiceListPage";
import VoiceClonePage from "@/pages/voices/VoiceClonePage";
import VoiceDesignPage from "@/pages/voices/VoiceDesignPage";
import FileService from "@/pages/FileService";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="settings" element={<Settings />} />
        <Route path="chat" element={<Chat />} />
        <Route path="tts" element={<TTS />} />
        <Route path="tts-async" element={<TtsAsync />} />
        <Route path="music" element={<Music />} />
        <Route path="image" element={<Image />} />
        <Route path="video" element={<Video />} />
        <Route path="video-agent" element={<VideoAgent />} />
        <Route path="voices" element={<VoicesLayout />}>
          <Route index element={<Navigate to="list" replace />} />
          <Route path="list" element={<VoiceListPage />} />
          <Route path="clone" element={<VoiceClonePage />} />
          <Route path="design" element={<VoiceDesignPage />} />
        </Route>
        <Route path="files" element={<FileService />} />
      </Route>
    </Routes>
  );
}