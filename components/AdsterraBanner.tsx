import React from 'react';

interface AdsterraBannerProps {
  adKey: string;
  width: number;
  height: number;
  className?: string;
}

export const AdsterraBanner: React.FC<AdsterraBannerProps> = ({
  adKey,
  width,
  height,
  className = '',
}) => {
  const srcDoc = `<!DOCTYPE html>
<html>
<head><style>body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;justify-content:center;align-items:center;}</style></head>
<body>
<script>
  atOptions = {
    'key': '${adKey}',
    'format': 'iframe',
    'height': ${height},
    'width': ${width},
    'params': {}
  };
</script>
<script data-cfasync="false" src="https://bancadeltempoidea.org/22/${adKey}"></script>
</body>
</html>`;

  return (
    <div className={`flex justify-center overflow-hidden ${className}`}>
      <iframe
        title={`ad-${adKey}`}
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
