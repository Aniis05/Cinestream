import { Film, Tv, Play, Video, CameraOff, MonitorPlay, Sparkles, Clapperboard, Star, Camera, Heart, Music, Image, Aperture, Crop, Layers, Palette, Brush, PenTool, Wand2, Sparkle, Zap, Bolt, Flame, Sun, Moon, Cloud, CloudRain, Rainbow, CirclePlay } from "lucide-react";

interface IconComponentProps {
  iconName: string;
  className?: string;
}

export function IconComponent({ iconName, className = "w-5 h-5" }: IconComponentProps) {
  const iconMap: { [key: string]: any } = {
    'film': Film,
    'tv': Tv,
    'play': Play,
    'video': Video,
    'camera-off': CameraOff,
    'monitor-play': MonitorPlay,
    'sparkles': Sparkles,
    'clapperboard': Clapperboard,
    'star': Star,
    'camera': Camera,
    'heart': Heart,
    'music': Music,
    'image': Image,
    'aperture': Aperture,
    'crop': Crop,
    'layers': Layers,
    'palette': Palette,
    'brush': Brush,
    'pen-tool': PenTool,
    'wand-2': Wand2,
    'sparkle': Sparkle,
    'zap': Zap,
    'bolt': Bolt,
    'flame': Flame,
    'sun': Sun,
    'moon': Moon,
    'cloud': Cloud,
    'cloud-rain': CloudRain,
    'rainbow': Rainbow,
    'circle-play': CirclePlay
  };

  const Icon = iconMap[iconName?.toLowerCase()] || Film;
  return <Icon className={className} />;
}
