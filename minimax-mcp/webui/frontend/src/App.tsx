import { Route, Routes } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Settings from "@/pages/Settings";
import Chat from "@/pages/Chat";
import TTS from "@/pages/TTS";
import Image from "@/pages/Image";
import Video from "@/pages/Video";
import Music from "@/pages/Music";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="settings" element={<Settings />} />
        <Route path="chat" element={<Chat />} />
        <Route path="tts" element={<TTS />} />
        <Route path="image" element={<Image />} />
        <Route path="video" element={<Video />} />
        <Route path="music" element={<Music />} />
      </Route>
    </Routes>
  );
}