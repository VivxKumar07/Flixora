
import { useState, useEffect } from 'react';

export type NetworkSpeed = 'slow' | 'fast' | 'unknown';

export function useNetworkSpeed() {
  const [speed, setSpeed] = useState<NetworkSpeed>('unknown');

  useEffect(() => {
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    
    if (connection) {
      const updateConnection = () => {
        // effectiveType can be 'slow-2g', '2g', '3g', '4g'
        if (connection.effectiveType === '4g' || connection.downlink > 5) {
          setSpeed('fast');
        } else {
          setSpeed('slow');
        }
      };
      
      connection.addEventListener('change', updateConnection);
      updateConnection();
      
      return () => connection.removeEventListener('change', updateConnection);
    } else {
      // Fallback for browsers that don't support the Network Information API
      setSpeed('fast'); // Default to fast to avoid flickering
    }
  }, []);

  return speed;
}
