/** @type {import('next').NextConfig} */
const nextConfig = {
  // reactStrictMode: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.yandex.net',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.userapi.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'bike-caucasus.hb.vkcs.cloud',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'bike-caucasus-dev.hb.vkcs.cloud',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'bike-caucasus-dev.hb.bizmrg.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'bike-caucasus.hb.bizmrg.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'gw.cmo.sai.msu.ru',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'openweathermap.org',
        port: '',
        pathname: '/**',
      },
    ],
    qualities: [50, 75, 100],
    // Next.js 16 блокирует оптимизацию изображений с хостов, которые резолвятся
    // в приватные IP. VK Cloud (bike-caucasus.hb.bizmrg.com / vkcs.cloud) в
    // некоторых сетях отдаётся NAT64-адресом 64:ff9b::..., поэтому аватары и
    // картинки новостей не грузятся через /_next/image. Включаем через env
    // (в production по умолчанию выключено; при необходимости задайте
    // IMAGES_ALLOW_LOCAL_IP=true в окружении сервера).
    dangerouslyAllowLocalIP: process.env.IMAGES_ALLOW_LOCAL_IP === 'true',
  },
  experimental: {
    proxyClientMaxBodySize: '50mb', // 50MB
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
};

export default nextConfig;
