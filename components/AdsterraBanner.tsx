import React from 'react';

interface AdsterraBannerProps {
  adKey: string;
  width: number;
  height: number;
  className?: string;
}

const NETLIFY_KEY_MAP: Record<string, string> = {
  '7d8a0b9a5436872e3e10f0d2869118b3': '75b09e8c4002e43b11add73671418d9a', // 468x60
  '743adba86b3411e0e054a83d03170251': 'b40767cd5328f4272046918351328c67', // 320x50
  'f6f3d1496a245c84130905c8583f5d2c': '660aa834a27d15412653fd6b1442c14e', // 160x300
  'b2fa6a816ec24d7ef7c5cbd5d5ebb3eb': '53e59d88ba6a5b5f974abc30ff9b3c1c', // 160x600
  '684829c703fb8b39d521e58c92e96c45': '33ede44fa28d4110c73c16ad0f3d9e38', // 300x250
  '02c9707e97ff181d8b7484329730d258': '5c0a650cd3bf3e5773fad4fe760b0215', // 728x90
};

export const AdsterraBanner: React.FC<AdsterraBannerProps> = ({
  adKey,
  width,
  height,
  className = '',
}) => {
  const isNetlify = typeof window !== 'undefined' && window.location.hostname.includes('netlify.app');
  const resolvedKey = (isNetlify && NETLIFY_KEY_MAP[adKey]) || adKey;

  const srcDoc = `<!DOCTYPE html>
<html>
<head><style>body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;justify-content:center;align-items:center;}</style></head>
<body>
<script>
  atOptions = {
    'key': '${resolvedKey}',
    'format': 'iframe',
    'height': ${height},
    'width': ${width},
    'params': {}
  };
</script>
<script data-cfasync="false" src="https://bancadeltempoidea.org/22/${resolvedKey}"></script>
</body>
</html>`;

  return (
    <div className={`flex justify-center overflow-hidden ${className}`}>
      <iframe
        title={`ad-${resolvedKey}`}
        srcDoc={srcDoc}
        width={width}
        height={height}
        style={{ border: 0, width: `${width}px`, height: `${height}px` }}
        scrolling="no"
      />
    </div>
  );
};

export const AdsterraResponsiveLeaderboard: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`w-full flex justify-center my-2 md:my-4 ${className}`}>
    <div className="hidden md:block">
      <AdsterraBanner adKey="02c9707e97ff181d8b7484329730d258" width={728} height={90} />
    </div>
    <div className="block md:hidden">
      <AdsterraBanner adKey="743adba86b3411e0e054a83d03170251" width={320} height={50} />
    </div>
  </div>
);

export const SMARTLINK_DIRECTYP = 'https://directyp.org/4/7cf992b87bb74a37f5df4e0b9bf556d9';
export const SMARTLINK_ASIAFILM = 'https://asiafilm.org/4/5f7bbe43ff8e74a5eca610575fc56674';

export default AdsterraBanner;
