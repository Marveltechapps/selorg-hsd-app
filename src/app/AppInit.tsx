import {useEffect} from 'react';
import {useAuth} from '../hooks';
import {useAppSelector} from '../store/hooks';
import {deviceApi} from '../services/api';
import {config} from '../config/config';

/** Runs launch-time bootstrap + heartbeat. Renders nothing. */
export const AppInit: React.FC = () => {
  const {bootstrap} = useAuth();
  const authed = useAppSelector(s => s.auth.status === 'authenticated');

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!authed) {
      return;
    }
    deviceApi.heartbeat().catch(() => {});
    const iv = setInterval(() => {
      deviceApi.heartbeat().catch(() => {});
    }, config.HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(iv);
  }, [authed]);

  return null;
};
