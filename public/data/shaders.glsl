// Shaders of Sultan Chronicles, and of Babylon.js (Apache License 2.0, see LICENSE-babylon.txt).
//@ default.vert
#define CUSTOM_VERTEX_EXTENSION
layout(std140,column_major) uniform;uniform Material
{vec4 diffuseLeftColor;vec4 diffuseRightColor;vec4 opacityParts;vec4 reflectionLeftColor;vec4 reflectionRightColor;vec4 refractionLeftColor;vec4 refractionRightColor;vec4 emissiveLeftColor;vec4 emissiveRightColor;vec2 vDiffuseInfos;vec2 vAmbientInfos;vec2 vOpacityInfos;vec2 vEmissiveInfos;vec2 vLightmapInfos;vec2 vSpecularInfos;vec3 vBumpInfos;mat4 diffuseMatrix;mat4 ambientMatrix;mat4 opacityMatrix;mat4 emissiveMatrix;mat4 lightmapMatrix;mat4 specularMatrix;mat4 bumpMatrix;vec2 vTangentSpaceParams;float pointSize;float alphaCutOff;mat4 refractionMatrix;vec4 vRefractionInfos;vec3 vRefractionPosition;vec3 vRefractionSize;vec4 vSpecularColor;vec3 vEmissiveColor;vec4 vDiffuseColor;vec3 vAmbientColor;vec4 cameraInfo;vec4 vTextureRepetitionHexTilingParams;vec2 vReflectionInfos;mat4 reflectionMatrix;vec3 vReflectionPosition;vec3 vReflectionSize;
#define ADDITIONAL_UBO_DECLARATION
};
layout(std140,column_major) uniform;uniform Scene {mat4 viewProjection;
#ifdef MULTIVIEW
mat4 viewProjectionR;
#endif 
mat4 view;mat4 projection;vec4 vEyePosition;mat4 inverseProjection;};

#ifdef WEBGL2
uniform mat4 world;uniform float visibility;
#else
layout(std140,column_major) uniform;uniform Mesh
{mat4 world;float visibility;};
#endif
#define WORLD_UBO


#define CUSTOM_VERTEX_BEGIN
in vec3 position;
#ifdef NORMAL
in vec3 normal;
#endif
#ifdef TANGENT
in vec4 tangent;
#endif
#ifdef UV1
in vec2 uv;
#endif
#ifdef UV2
in vec2 uv2;
#endif

#ifdef UV3
in vec2 uv3;
#endif

#ifdef UV4
in vec2 uv4;
#endif

#ifdef UV5
in vec2 uv5;
#endif

#ifdef UV6
in vec2 uv6;
#endif


#ifdef VERTEXCOLOR
in vec4 color;
#endif
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

#if NUM_BONE_INFLUENCERS>0
in vec4 matricesIndices;in vec4 matricesWeights;
#if NUM_BONE_INFLUENCERS>4
in vec4 matricesIndicesExtra;in vec4 matricesWeightsExtra;
#endif
#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#ifdef BONETEXTURE
uniform highp sampler2D boneSampler;uniform vec2 boneTextureInfo;
#else
uniform mat4 mBones[BonesPerMesh];
#endif
#ifdef BONES_VELOCITY_ENABLED
uniform mat4 mPreviousBones[BonesPerMesh];
#endif
#ifdef BONETEXTURE
#define inline
mat4 readMatrixFromRawSampler(sampler2D smp,float index)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4; 
int textureWidth=int(boneTextureInfo.x);int y=int(offset)/textureWidth;int x=int(offset) % textureWidth;vec4 m0=texelFetch(smp,ivec2(x+0,y),0);vec4 m1=texelFetch(smp,ivec2(x+1,y),0);vec4 m2=texelFetch(smp,ivec2(x+2,y),0);vec4 m3=texelFetch(smp,ivec2(x+3,y),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float y=floor(offset/boneTextureInfo.x);float x=offset-y*boneTextureInfo.x;float dy=1.0/boneTextureInfo.y;float dx=1.0/boneTextureInfo.x;vec4 m0=texture(smp,vec2(dx*(x+0.5),dy*(y+0.5)));vec4 m1=texture(smp,vec2(dx*(x+1.5),dy*(y+0.5)));vec4 m2=texture(smp,vec2(dx*(x+2.5),dy*(y+0.5)));vec4 m3=texture(smp,vec2(dx*(x+3.5),dy*(y+0.5))); 
return mat4(m0,m1,m2,m3);
#endif
}
#endif
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform float bakedVertexAnimationTime;
#if !defined(WEBGL2) && !defined(WEBGPU)
uniform vec2 bakedVertexAnimationTextureSizeInverted;
#endif
uniform vec4 bakedVertexAnimationSettings;uniform sampler2D bakedVertexAnimationTexture;
#ifdef INSTANCES
in vec4 bakedVertexAnimationSettingsInstanced;
#endif
#define inline
mat4 readMatrixFromRawSamplerVAT(sampler2D smp,float index,float frame)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4;int frameUV=int(frame);vec4 m0=texelFetch(smp,ivec2(offset+0,frameUV),0);vec4 m1=texelFetch(smp,ivec2(offset+1,frameUV),0);vec4 m2=texelFetch(smp,ivec2(offset+2,frameUV),0);vec4 m3=texelFetch(smp,ivec2(offset+3,frameUV),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float frameUV=(frame+0.5)*bakedVertexAnimationTextureSizeInverted.y;float dx=bakedVertexAnimationTextureSizeInverted.x;vec4 m0=texture(smp,vec2(dx*(offset+0.5),frameUV));vec4 m1=texture(smp,vec2(dx*(offset+1.5),frameUV));vec4 m2=texture(smp,vec2(dx*(offset+2.5),frameUV));vec4 m3=texture(smp,vec2(dx*(offset+3.5),frameUV));return mat4(m0,m1,m2,m3);
#endif
}
#endif

#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif

#ifdef PREPASS
#ifdef PREPASS_LOCAL_POSITION
out vec3 vPosition;
#endif
#ifdef PREPASS_DEPTH
out vec3 vViewPos;
#endif
#ifdef PREPASS_NORMALIZED_VIEW_DEPTH
out float vNormViewDepth;
#endif
#if defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR)
uniform mat4 previousViewProjection;out vec4 vCurrentPosition;out vec4 vPreviousPosition;
#endif
#endif

#ifdef MAINUV1
out vec2 vMainUV1;
#endif

#ifdef MAINUV2
out vec2 vMainUV2;
#endif

#ifdef MAINUV3
out vec2 vMainUV3;
#endif

#ifdef MAINUV4
out vec2 vMainUV4;
#endif

#ifdef MAINUV5
out vec2 vMainUV5;
#endif

#ifdef MAINUV6
out vec2 vMainUV6;
#endif


#if defined(DIFFUSE) && DIFFUSEDIRECTUV==0
out vec2 vDiffuseUV;
#endif

#if defined(DETAIL) && DETAILDIRECTUV==0
out vec2 vDetailUV;
#endif

#if defined(AMBIENT) && AMBIENTDIRECTUV==0
out vec2 vAmbientUV;
#endif

#if defined(OPACITY) && OPACITYDIRECTUV==0
out vec2 vOpacityUV;
#endif

#if defined(EMISSIVE) && EMISSIVEDIRECTUV==0
out vec2 vEmissiveUV;
#endif

#if defined(LIGHTMAP) && LIGHTMAPDIRECTUV==0
out vec2 vLightmapUV;
#endif

#if defined(SPECULARTERM)
#if defined(SPECULAR) && SPECULARDIRECTUV==0
out vec2 vSpecularUV;
#endif

#endif
#if defined(BUMP) && BUMPDIRECTUV==0
out vec2 vBumpUV;
#endif

#if defined(DECAL) && DECALDIRECTUV==0
out vec2 vDecalUV;
#endif

out vec3 vPositionW;
#ifdef NORMAL
out vec3 vNormalW;
#endif
#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
out vec4 vColor;
#endif
#if defined(BUMP) || defined(BENTNORMAL) || defined(PARALLAX) || defined(CLEARCOAT_BUMP) || defined(ANISOTROPIC)
#if defined(TANGENT) && defined(NORMAL) 
out mat3 vTBN;
#endif
#endif

#ifdef CLIPPLANE
uniform vec4 vClipPlane;out float fClipDistance;
#endif
#ifdef CLIPPLANE2
uniform vec4 vClipPlane2;out float fClipDistance2;
#endif
#ifdef CLIPPLANE3
uniform vec4 vClipPlane3;out float fClipDistance3;
#endif
#ifdef CLIPPLANE4
uniform vec4 vClipPlane4;out float fClipDistance4;
#endif
#ifdef CLIPPLANE5
uniform vec4 vClipPlane5;out float fClipDistance5;
#endif
#ifdef CLIPPLANE6
uniform vec4 vClipPlane6;out float fClipDistance6;
#endif

#ifdef FOG
out vec3 vFogDistance;
#endif

#ifdef LIGHT0
uniform Light0
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT0
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT0)
vec4 vLightFalloff;
#elif defined(HEMILIGHT0)
vec3 vLightGround;
#elif defined(CLUSTLIGHT0)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light0;
#ifdef SHADOW0
#ifdef SHADOWCSM0
// where a point lies for the sun is found out for each pixel and only for the slice it is in, see default.frag
#elif defined(SHADOWCUBE0)
#else
out vec4 vPositionFromLight0;out float vDepthMetric0;uniform mat4 lightMatrix0;
#endif
#endif
#endif

#ifdef LIGHT1
uniform Light1
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT1
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT1)
vec4 vLightFalloff;
#elif defined(HEMILIGHT1)
vec3 vLightGround;
#elif defined(CLUSTLIGHT1)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light1;
#ifdef SHADOW1
#ifdef SHADOWCSM1
uniform mat4 lightMatrix1[SHADOWCSMNUM_CASCADES1];out vec4 vPositionFromLight1[SHADOWCSMNUM_CASCADES1];out float vDepthMetric1[SHADOWCSMNUM_CASCADES1];out vec4 vPositionFromCamera1;
#elif defined(SHADOWCUBE1)
#else
out vec4 vPositionFromLight1;out float vDepthMetric1;uniform mat4 lightMatrix1;
#endif
#endif
#endif

#ifdef LIGHT2
uniform Light2
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT2
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT2)
vec4 vLightFalloff;
#elif defined(HEMILIGHT2)
vec3 vLightGround;
#elif defined(CLUSTLIGHT2)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light2;
#ifdef SHADOW2
#ifdef SHADOWCSM2
uniform mat4 lightMatrix2[SHADOWCSMNUM_CASCADES2];out vec4 vPositionFromLight2[SHADOWCSMNUM_CASCADES2];out float vDepthMetric2[SHADOWCSMNUM_CASCADES2];out vec4 vPositionFromCamera2;
#elif defined(SHADOWCUBE2)
#else
out vec4 vPositionFromLight2;out float vDepthMetric2;uniform mat4 lightMatrix2;
#endif
#endif
#endif

#ifdef LIGHT3
uniform Light3
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT3
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT3)
vec4 vLightFalloff;
#elif defined(HEMILIGHT3)
vec3 vLightGround;
#elif defined(CLUSTLIGHT3)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light3;
#ifdef SHADOW3
#ifdef SHADOWCSM3
uniform mat4 lightMatrix3[SHADOWCSMNUM_CASCADES3];out vec4 vPositionFromLight3[SHADOWCSMNUM_CASCADES3];out float vDepthMetric3[SHADOWCSMNUM_CASCADES3];out vec4 vPositionFromCamera3;
#elif defined(SHADOWCUBE3)
#else
out vec4 vPositionFromLight3;out float vDepthMetric3;uniform mat4 lightMatrix3;
#endif
#endif
#endif


#ifdef MORPHTARGETS
uniform float morphTargetInfluences[NUM_MORPH_INFLUENCERS];
#ifdef MORPHTARGETS_TEXTURE 
uniform float morphTargetTextureIndices[NUM_MORPH_INFLUENCERS];uniform vec3 morphTargetTextureInfo;uniform highp sampler2DArray morphTargets;vec3 readVector3FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0).xyz;
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV).xyz;
#endif
}
vec4 readVector4FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0);
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV);
#endif
}
#endif
#endif


#ifdef REFLECTIONMAP_SKYBOX
out vec3 vPositionUVW;
#endif
#if defined(REFLECTIONMAP_EQUIRECTANGULAR_FIXED) || defined(REFLECTIONMAP_MIRROREDEQUIRECTANGULAR_FIXED)
out vec3 vDirectionW;
#endif
#if defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
out float vViewDepth;
#endif
#ifdef LOGARITHMICDEPTH
uniform float logarithmicDepthConstant;out float vFragmentDepth;
#endif

#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
vec3 positionUpdated=position;
#ifdef NORMAL
vec3 normalUpdated=normal;
#endif
#ifdef TANGENT
vec4 tangentUpdated=tangent;
#endif
#ifdef UV1
vec2 uvUpdated=uv;
#endif
#ifdef UV2
vec2 uv2Updated=uv2;
#endif
#ifdef VERTEXCOLOR
vec4 colorUpdated=color;
#endif
#ifdef MORPHTARGETS
#ifdef MORPHTARGETS_TEXTURE
float vertexID;
#endif
#endif


#ifdef REFLECTIONMAP_SKYBOX
vPositionUVW=positionUpdated;
#endif
#define CUSTOM_VERTEX_UPDATE_POSITION
#define CUSTOM_VERTEX_UPDATE_NORMAL
#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

#if defined(PREPASS) && (defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR)) && !defined(BONES_VELOCITY_ENABLED)
vCurrentPosition=viewProjection*finalWorld*vec4(positionUpdated,1.0);vPreviousPosition=previousViewProjection*finalPreviousWorld*vec4(positionUpdated,1.0);
#endif
#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#if NUM_BONE_INFLUENCERS>0
mat4 influence;
#ifdef BONETEXTURE
influence=readMatrixFromRawSampler(boneSampler,matricesIndices[0])*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[1])*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[2])*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[3])*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[0])*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[1])*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[2])*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[3])*matricesWeightsExtra[3];
#endif
#else
influence=mBones[int(matricesIndices[0])]*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=mBones[int(matricesIndices[1])]*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=mBones[int(matricesIndices[2])]*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=mBones[int(matricesIndices[3])]*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=mBones[int(matricesIndicesExtra[0])]*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=mBones[int(matricesIndicesExtra[1])]*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=mBones[int(matricesIndicesExtra[2])]*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=mBones[int(matricesIndicesExtra[3])]*matricesWeightsExtra[3];
#endif
#endif
finalWorld=finalWorld*influence;
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
#define BVASNAME bakedVertexAnimationSettingsInstanced
#else
#define BVASNAME bakedVertexAnimationSettings
#endif
float VATStartFrame=BVASNAME.x;float VATEndFrame=BVASNAME.y;float VATOffsetFrame=BVASNAME.z;float VATSpeed=BVASNAME.w;float totalFrames=VATEndFrame-VATStartFrame+1.0;float time=bakedVertexAnimationTime*VATSpeed/totalFrames;float frameCorrection=time<1.0 ? 0.0 : 1.0;float numOfFrames=totalFrames-frameCorrection;float VATFrameNum=fract(time)*numOfFrames;VATFrameNum=mod(VATFrameNum+VATOffsetFrame,numOfFrames);VATFrameNum=floor(VATFrameNum);VATFrameNum+=VATStartFrame+frameCorrection;mat4 VATInfluence;VATInfluence=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[0],VATFrameNum)*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[1],VATFrameNum)*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[2],VATFrameNum)*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[3],VATFrameNum)*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[0],VATFrameNum)*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[1],VATFrameNum)*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[2],VATFrameNum)*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[3],VATFrameNum)*matricesWeightsExtra[3];
#endif
finalWorld=finalWorld*VATInfluence;}
#endif

vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);
#ifdef NORMAL
mat3 normalWorld=mat3(finalWorld);
#if defined(INSTANCES) && defined(THIN_INSTANCES)
vNormalW=normalUpdated/vec3(dot(normalWorld[0],normalWorld[0]),dot(normalWorld[1],normalWorld[1]),dot(normalWorld[2],normalWorld[2]));vNormalW=normalize(normalWorld*vNormalW);
#else
#ifdef NONUNIFORMSCALING
normalWorld=transposeMat3(inverseMat3(normalWorld));
#endif
vNormalW=normalize(normalWorld*normalUpdated);
#endif
#endif
#define CUSTOM_VERTEX_UPDATE_WORLDPOS
#ifdef MULTIVIEW
if (gl_ViewID_OVR==0u) {gl_Position=viewProjection*worldPos;} else {gl_Position=viewProjectionR*worldPos;}
#else
gl_Position=viewProjection*worldPos;
#endif
vPositionW=vec3(worldPos);
#ifdef PREPASS
#ifdef PREPASS_DEPTH
vViewPos=(view*worldPos).rgb;
#endif
#ifdef PREPASS_NORMALIZED_VIEW_DEPTH
vNormViewDepth=((view*worldPos).z-cameraInfo.x)/(cameraInfo.y-cameraInfo.x);
#endif
#ifdef PREPASS_LOCAL_POSITION
vPosition=positionUpdated.xyz;
#endif
#if (defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR)) && defined(BONES_VELOCITY_ENABLED)
vCurrentPosition=viewProjection*worldPos;
#if NUM_BONE_INFLUENCERS>0
mat4 previousInfluence;previousInfluence=mPreviousBones[int(matricesIndices[0])]*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
previousInfluence+=mPreviousBones[int(matricesIndices[1])]*matricesWeights[1];
#endif 
#if NUM_BONE_INFLUENCERS>2
previousInfluence+=mPreviousBones[int(matricesIndices[2])]*matricesWeights[2];
#endif 
#if NUM_BONE_INFLUENCERS>3
previousInfluence+=mPreviousBones[int(matricesIndices[3])]*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
previousInfluence+=mPreviousBones[int(matricesIndicesExtra[0])]*matricesWeightsExtra[0];
#endif 
#if NUM_BONE_INFLUENCERS>5
previousInfluence+=mPreviousBones[int(matricesIndicesExtra[1])]*matricesWeightsExtra[1];
#endif 
#if NUM_BONE_INFLUENCERS>6
previousInfluence+=mPreviousBones[int(matricesIndicesExtra[2])]*matricesWeightsExtra[2];
#endif 
#if NUM_BONE_INFLUENCERS>7
previousInfluence+=mPreviousBones[int(matricesIndicesExtra[3])]*matricesWeightsExtra[3];
#endif
vPreviousPosition=previousViewProjection*finalPreviousWorld*previousInfluence*vec4(positionUpdated,1.0);
#else
vPreviousPosition=previousViewProjection*finalPreviousWorld*vec4(positionUpdated,1.0);
#endif
#endif

#endif
#if defined(REFLECTIONMAP_EQUIRECTANGULAR_FIXED) || defined(REFLECTIONMAP_MIRROREDEQUIRECTANGULAR_FIXED)
vDirectionW=normalize(vec3(finalWorld*vec4(positionUpdated,0.0)));
#endif
#if defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
#ifdef RIGHT_HANDED
vViewDepth=-(view*worldPos).z;
#else
vViewDepth=(view*worldPos).z;
#endif
#endif
#ifndef UV1
vec2 uvUpdated=vec2(0.,0.);
#endif
#ifndef UV2
vec2 uv2Updated=vec2(0.,0.);
#endif
#ifdef MAINUV1
vMainUV1=uvUpdated;
#endif
#ifdef MAINUV2
vMainUV2=uv2Updated;
#endif
#if !defined(UV3) && defined(MAINUV3)
vec2 uv3=vec2(0.,0.);
#endif
#ifdef MAINUV3
vMainUV3=uv3;
#endif

#if !defined(UV4) && defined(MAINUV4)
vec2 uv4=vec2(0.,0.);
#endif
#ifdef MAINUV4
vMainUV4=uv4;
#endif

#if !defined(UV5) && defined(MAINUV5)
vec2 uv5=vec2(0.,0.);
#endif
#ifdef MAINUV5
vMainUV5=uv5;
#endif

#if !defined(UV6) && defined(MAINUV6)
vec2 uv6=vec2(0.,0.);
#endif
#ifdef MAINUV6
vMainUV6=uv6;
#endif


#if defined(DIFFUSE) && DIFFUSEDIRECTUV==0
if (vDiffuseInfos.x==0.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vDiffuseInfos.x==1.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vDiffuseInfos.x==2.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vDiffuseInfos.x==3.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vDiffuseInfos.x==4.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vDiffuseInfos.x==5.)
{vDiffuseUV=vec2(diffuseMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(DETAIL) && DETAILDIRECTUV==0
if (vDetailInfos.x==0.)
{vDetailUV=vec2(detailMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vDetailInfos.x==1.)
{vDetailUV=vec2(detailMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vDetailInfos.x==2.)
{vDetailUV=vec2(detailMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vDetailInfos.x==3.)
{vDetailUV=vec2(detailMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vDetailInfos.x==4.)
{vDetailUV=vec2(detailMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vDetailInfos.x==5.)
{vDetailUV=vec2(detailMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(AMBIENT) && AMBIENTDIRECTUV==0
if (vAmbientInfos.x==0.)
{vAmbientUV=vec2(ambientMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vAmbientInfos.x==1.)
{vAmbientUV=vec2(ambientMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vAmbientInfos.x==2.)
{vAmbientUV=vec2(ambientMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vAmbientInfos.x==3.)
{vAmbientUV=vec2(ambientMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vAmbientInfos.x==4.)
{vAmbientUV=vec2(ambientMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vAmbientInfos.x==5.)
{vAmbientUV=vec2(ambientMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(OPACITY) && OPACITYDIRECTUV==0
if (vOpacityInfos.x==0.)
{vOpacityUV=vec2(opacityMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vOpacityInfos.x==1.)
{vOpacityUV=vec2(opacityMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vOpacityInfos.x==2.)
{vOpacityUV=vec2(opacityMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vOpacityInfos.x==3.)
{vOpacityUV=vec2(opacityMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vOpacityInfos.x==4.)
{vOpacityUV=vec2(opacityMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vOpacityInfos.x==5.)
{vOpacityUV=vec2(opacityMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(EMISSIVE) && EMISSIVEDIRECTUV==0
if (vEmissiveInfos.x==0.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vEmissiveInfos.x==1.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vEmissiveInfos.x==2.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vEmissiveInfos.x==3.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vEmissiveInfos.x==4.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vEmissiveInfos.x==5.)
{vEmissiveUV=vec2(emissiveMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(LIGHTMAP) && LIGHTMAPDIRECTUV==0
if (vLightmapInfos.x==0.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vLightmapInfos.x==1.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vLightmapInfos.x==2.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vLightmapInfos.x==3.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vLightmapInfos.x==4.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vLightmapInfos.x==5.)
{vLightmapUV=vec2(lightmapMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(SPECULARTERM)
#if defined(SPECULAR) && SPECULARDIRECTUV==0
if (vSpecularInfos.x==0.)
{vSpecularUV=vec2(specularMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vSpecularInfos.x==1.)
{vSpecularUV=vec2(specularMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vSpecularInfos.x==2.)
{vSpecularUV=vec2(specularMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vSpecularInfos.x==3.)
{vSpecularUV=vec2(specularMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vSpecularInfos.x==4.)
{vSpecularUV=vec2(specularMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vSpecularInfos.x==5.)
{vSpecularUV=vec2(specularMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#endif
#if defined(BUMP) && BUMPDIRECTUV==0
if (vBumpInfos.x==0.)
{vBumpUV=vec2(bumpMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vBumpInfos.x==1.)
{vBumpUV=vec2(bumpMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vBumpInfos.x==2.)
{vBumpUV=vec2(bumpMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vBumpInfos.x==3.)
{vBumpUV=vec2(bumpMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vBumpInfos.x==4.)
{vBumpUV=vec2(bumpMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vBumpInfos.x==5.)
{vBumpUV=vec2(bumpMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(DECAL) && DECALDIRECTUV==0
if (vDecalInfos.x==0.)
{vDecalUV=vec2(decalMatrix*vec4(uvUpdated,1.0,0.0));}
#ifdef UV2
else if (vDecalInfos.x==1.)
{vDecalUV=vec2(decalMatrix*vec4(uv2Updated,1.0,0.0));}
#endif
#ifdef UV3
else if (vDecalInfos.x==2.)
{vDecalUV=vec2(decalMatrix*vec4(uv3,1.0,0.0));}
#endif
#ifdef UV4
else if (vDecalInfos.x==3.)
{vDecalUV=vec2(decalMatrix*vec4(uv4,1.0,0.0));}
#endif
#ifdef UV5
else if (vDecalInfos.x==4.)
{vDecalUV=vec2(decalMatrix*vec4(uv5,1.0,0.0));}
#endif
#ifdef UV6
else if (vDecalInfos.x==5.)
{vDecalUV=vec2(decalMatrix*vec4(uv6,1.0,0.0));}
#endif
#endif

#if defined(BUMP) || defined(BENTNORMAL) || defined(PARALLAX) || defined(CLEARCOAT_BUMP) || defined(ANISOTROPIC)
#if defined(TANGENT) && defined(NORMAL)
vec3 tbnNormal=normalize(normalUpdated);vec3 tbnTangent=normalize(tangentUpdated.xyz);vec3 tbnBitangent=cross(tbnNormal,tbnTangent)*tangentUpdated.w;vTBN=mat3(finalWorld)*mat3(tbnTangent,tbnBitangent,tbnNormal);
#endif
#endif

#ifdef CLIPPLANE
fClipDistance=dot(worldPos,vClipPlane);
#endif
#ifdef CLIPPLANE2
fClipDistance2=dot(worldPos,vClipPlane2);
#endif
#ifdef CLIPPLANE3
fClipDistance3=dot(worldPos,vClipPlane3);
#endif
#ifdef CLIPPLANE4
fClipDistance4=dot(worldPos,vClipPlane4);
#endif
#ifdef CLIPPLANE5
fClipDistance5=dot(worldPos,vClipPlane5);
#endif
#ifdef CLIPPLANE6
fClipDistance6=dot(worldPos,vClipPlane6);
#endif

#ifdef FOG
vFogDistance=(view*worldPos).xyz;
#endif

#ifdef SHADOWS
#if defined(SHADOWCSM0)
#elif defined(SHADOW0) && !defined(SHADOWCUBE0)
vPositionFromLight0=lightMatrix0*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric0=(-vPositionFromLight0.z+light0.depthValues.x)/light0.depthValues.y;
#else
vDepthMetric0=(vPositionFromLight0.z+light0.depthValues.x)/light0.depthValues.y;
#endif
#endif
#endif

#ifdef SHADOWS
#if defined(SHADOWCSM1)
vPositionFromCamera1=view*worldPos;for (int i=0; i<SHADOWCSMNUM_CASCADES1; i++) {vPositionFromLight1[i]=lightMatrix1[i]*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric1[i]=(-vPositionFromLight1[i].z+light1.depthValues.x)/light1.depthValues.y;
#else
vDepthMetric1[i]=(vPositionFromLight1[i].z+light1.depthValues.x)/light1.depthValues.y;
#endif
}
#elif defined(SHADOW1) && !defined(SHADOWCUBE1)
vPositionFromLight1=lightMatrix1*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric1=(-vPositionFromLight1.z+light1.depthValues.x)/light1.depthValues.y;
#else
vDepthMetric1=(vPositionFromLight1.z+light1.depthValues.x)/light1.depthValues.y;
#endif
#endif
#endif

#ifdef SHADOWS
#if defined(SHADOWCSM2)
vPositionFromCamera2=view*worldPos;for (int i=0; i<SHADOWCSMNUM_CASCADES2; i++) {vPositionFromLight2[i]=lightMatrix2[i]*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric2[i]=(-vPositionFromLight2[i].z+light2.depthValues.x)/light2.depthValues.y;
#else
vDepthMetric2[i]=(vPositionFromLight2[i].z+light2.depthValues.x)/light2.depthValues.y;
#endif
}
#elif defined(SHADOW2) && !defined(SHADOWCUBE2)
vPositionFromLight2=lightMatrix2*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric2=(-vPositionFromLight2.z+light2.depthValues.x)/light2.depthValues.y;
#else
vDepthMetric2=(vPositionFromLight2.z+light2.depthValues.x)/light2.depthValues.y;
#endif
#endif
#endif

#ifdef SHADOWS
#if defined(SHADOWCSM3)
vPositionFromCamera3=view*worldPos;for (int i=0; i<SHADOWCSMNUM_CASCADES3; i++) {vPositionFromLight3[i]=lightMatrix3[i]*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric3[i]=(-vPositionFromLight3[i].z+light3.depthValues.x)/light3.depthValues.y;
#else
vDepthMetric3[i]=(vPositionFromLight3[i].z+light3.depthValues.x)/light3.depthValues.y;
#endif
}
#elif defined(SHADOW3) && !defined(SHADOWCUBE3)
vPositionFromLight3=lightMatrix3*worldPos;
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric3=(-vPositionFromLight3.z+light3.depthValues.x)/light3.depthValues.y;
#else
vDepthMetric3=(vPositionFromLight3.z+light3.depthValues.x)/light3.depthValues.y;
#endif
#endif
#endif


#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
vColor=vec4(1.0);
#ifdef VERTEXCOLOR
#ifdef VERTEXALPHA
vColor*=colorUpdated;
#else
vColor.rgb*=colorUpdated.rgb;
#endif
#endif
#ifdef INSTANCESCOLOR
vColor*=instanceColor;
#endif
#endif

#if defined(POINTSIZE) && !defined(WEBGPU)
gl_PointSize=pointSize;
#endif

#ifdef LOGARITHMICDEPTH
vFragmentDepth=1.0+gl_Position.w;gl_Position.z=log2(max(0.000001,vFragmentDepth))*logarithmicDepthConstant;
#endif

#define CUSTOM_VERTEX_MAIN_END
}
//@ default.frag
// the light tells soft shadows how large a pixel would be without the spare room of the maps, not how many there are
#ifdef SCQUICK
#define SCMAP vec2(float(textureSize(shadowTexture0, 0).x), 1.0 / float(textureSize(shadowTexture0, 0).x))
#else
#define SCMAP light0.shadowsInfo.yz
#endif
#define CUSTOM_FRAGMENT_EXTENSION
layout(std140,column_major) uniform;uniform Material
{vec4 diffuseLeftColor;vec4 diffuseRightColor;vec4 opacityParts;vec4 reflectionLeftColor;vec4 reflectionRightColor;vec4 refractionLeftColor;vec4 refractionRightColor;vec4 emissiveLeftColor;vec4 emissiveRightColor;vec2 vDiffuseInfos;vec2 vAmbientInfos;vec2 vOpacityInfos;vec2 vEmissiveInfos;vec2 vLightmapInfos;vec2 vSpecularInfos;vec3 vBumpInfos;mat4 diffuseMatrix;mat4 ambientMatrix;mat4 opacityMatrix;mat4 emissiveMatrix;mat4 lightmapMatrix;mat4 specularMatrix;mat4 bumpMatrix;vec2 vTangentSpaceParams;float pointSize;float alphaCutOff;mat4 refractionMatrix;vec4 vRefractionInfos;vec3 vRefractionPosition;vec3 vRefractionSize;vec4 vSpecularColor;vec3 vEmissiveColor;vec4 vDiffuseColor;vec3 vAmbientColor;vec4 cameraInfo;vec4 vTextureRepetitionHexTilingParams;vec2 vReflectionInfos;mat4 reflectionMatrix;vec3 vReflectionPosition;vec3 vReflectionSize;
#define ADDITIONAL_UBO_DECLARATION
};
layout(std140,column_major) uniform;uniform Scene {mat4 viewProjection;
#ifdef MULTIVIEW
mat4 viewProjectionR;
#endif 
mat4 view;mat4 projection;vec4 vEyePosition;mat4 inverseProjection;};

#ifdef WEBGL2
uniform mat4 world;uniform float visibility;
#else
layout(std140,column_major) uniform;uniform Mesh
{mat4 world;float visibility;};
#endif
#define WORLD_UBO


#if defined(BUMP) || !defined(NORMAL)

#endif
#ifdef PREPASS

#ifdef PREPASS_MESH_BLEND_TAG
#if SCENE_MRT_COUNT>0
#if PREPASS_MESH_BLEND_TAG_INDEX==0
layout(location=0) out highp uvec4 meshBlendTagOutput;
#else
layout(location=0) out highp vec4 glFragData0;
#endif
#endif
#if SCENE_MRT_COUNT>1
#if PREPASS_MESH_BLEND_TAG_INDEX==1
layout(location=1) out highp uvec4 meshBlendTagOutput;
#else
layout(location=1) out highp vec4 glFragData1;
#endif
#endif
#if SCENE_MRT_COUNT>2
#if PREPASS_MESH_BLEND_TAG_INDEX==2
layout(location=2) out highp uvec4 meshBlendTagOutput;
#else
layout(location=2) out highp vec4 glFragData2;
#endif
#endif
#if SCENE_MRT_COUNT>3
#if PREPASS_MESH_BLEND_TAG_INDEX==3
layout(location=3) out highp uvec4 meshBlendTagOutput;
#else
layout(location=3) out highp vec4 glFragData3;
#endif
#endif
#if SCENE_MRT_COUNT>4
#if PREPASS_MESH_BLEND_TAG_INDEX==4
layout(location=4) out highp uvec4 meshBlendTagOutput;
#else
layout(location=4) out highp vec4 glFragData4;
#endif
#endif
#if SCENE_MRT_COUNT>5
#if PREPASS_MESH_BLEND_TAG_INDEX==5
layout(location=5) out highp uvec4 meshBlendTagOutput;
#else
layout(location=5) out highp vec4 glFragData5;
#endif
#endif
#if SCENE_MRT_COUNT>6
#if PREPASS_MESH_BLEND_TAG_INDEX==6
layout(location=6) out highp uvec4 meshBlendTagOutput;
#else
layout(location=6) out highp vec4 glFragData6;
#endif
#endif
#if SCENE_MRT_COUNT>7
#if PREPASS_MESH_BLEND_TAG_INDEX==7
layout(location=7) out highp uvec4 meshBlendTagOutput;
#else
layout(location=7) out highp vec4 glFragData7;
#endif
#endif
void writeGeometryFragmentOutput(highp int index,highp vec4 value) {
#if SCENE_MRT_COUNT>0 && PREPASS_MESH_BLEND_TAG_INDEX != 0
if (index==0) { glFragData0=value; }
#endif
#if SCENE_MRT_COUNT>1 && PREPASS_MESH_BLEND_TAG_INDEX != 1
if (index==1) { glFragData1=value; }
#endif
#if SCENE_MRT_COUNT>2 && PREPASS_MESH_BLEND_TAG_INDEX != 2
if (index==2) { glFragData2=value; }
#endif
#if SCENE_MRT_COUNT>3 && PREPASS_MESH_BLEND_TAG_INDEX != 3
if (index==3) { glFragData3=value; }
#endif
#if SCENE_MRT_COUNT>4 && PREPASS_MESH_BLEND_TAG_INDEX != 4
if (index==4) { glFragData4=value; }
#endif
#if SCENE_MRT_COUNT>5 && PREPASS_MESH_BLEND_TAG_INDEX != 5
if (index==5) { glFragData5=value; }
#endif
#if SCENE_MRT_COUNT>6 && PREPASS_MESH_BLEND_TAG_INDEX != 6
if (index==6) { glFragData6=value; }
#endif
#if SCENE_MRT_COUNT>7 && PREPASS_MESH_BLEND_TAG_INDEX != 7
if (index==7) { glFragData7=value; }
#endif
}
#define WRITE_GEOMETRY_FRAGMENT_OUTPUT(INDEX,VALUE) writeGeometryFragmentOutput(INDEX,VALUE)
#else
layout(location=0) out highp vec4 glFragData[SCENE_MRT_COUNT];
#define WRITE_GEOMETRY_FRAGMENT_OUTPUT(INDEX,VALUE) glFragData[INDEX]=VALUE
#endif
highp vec4 glFragColor;
#ifndef PREPASS_CUSTOM_VARYINGS
#ifdef PREPASS_LOCAL_POSITION
in highp vec3 vPosition;
#endif
#ifdef PREPASS_DEPTH
in highp vec3 vViewPos;
#endif
#ifdef PREPASS_NORMALIZED_VIEW_DEPTH
in highp float vNormViewDepth;
#endif
#if (defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR)) && !defined(PREPASS_VELOCITY_ZERO)
in highp vec4 vCurrentPosition;in highp vec4 vPreviousPosition;
#endif
#endif
#ifdef PREPASS_OBJECT_ID
uniform highp float objectId;
highp vec4 encodeObjectId(highp float objectId) {
#ifdef PREPASS_OBJECT_ID_R8
return vec4(objectId/255.0,0.0,0.0,1.0);
#else
highp float id=floor(objectId);highp vec3 encodedId=vec3(
floor(mod(id,16777216.0)/65536.0),
floor(mod(id,65536.0)/256.0),
mod(id,256.0)
)/255.0;return vec4(encodedId,step(0.5,id));
#endif
}

#endif
#ifdef PREPASS_MESH_BLEND_TAG
uniform highp int meshBlendTag;
#endif
#endif

#ifdef ORDER_INDEPENDENT_TRANSPARENCY

layout(location=0) out vec2 depth; 
layout(location=1) out vec4 frontColor;layout(location=2) out vec4 backColor;
#define MAX_DEPTH 99999.0
highp vec4 glFragColor;uniform highp sampler2D oitDepthSampler;uniform sampler2D oitFrontColorSampler;
#endif

layout(location = 0) out vec4 glFragColor;
#define CUSTOM_FRAGMENT_BEGIN
#ifdef LOGARITHMICDEPTH

#endif
in vec3 vPositionW;
#ifdef NORMAL
in vec3 vNormalW;
#endif
#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
in vec4 vColor;
#endif
#if defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
in float vViewDepth;
#endif
#ifdef MAINUV1
in vec2 vMainUV1;
#endif

#ifdef MAINUV2
in vec2 vMainUV2;
#endif

#ifdef MAINUV3
in vec2 vMainUV3;
#endif

#ifdef MAINUV4
in vec2 vMainUV4;
#endif

#ifdef MAINUV5
in vec2 vMainUV5;
#endif

#ifdef MAINUV6
in vec2 vMainUV6;
#endif


const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

#ifdef LIGHT0
uniform Light0
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT0
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT0)
vec4 vLightFalloff;
#elif defined(HEMILIGHT0)
vec3 vLightGround;
#elif defined(CLUSTLIGHT0)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light0;
#ifdef IESLIGHTTEXTURE0
uniform sampler2D iesLightTexture0;
#endif
#ifdef RECTAREALIGHTEMISSIONTEXTURE0
uniform sampler2D rectAreaLightEmissionTexture0;
#endif
#ifdef PROJECTEDLIGHTTEXTURE0
uniform mat4 textureProjectionMatrix0;uniform sampler2D projectionLightTexture0;
#endif
#ifdef CLUSTLIGHT0
uniform sampler2D lightDataTexture0;uniform highp sampler2D tileMaskTexture0;
#endif
#ifdef SHADOW0
#ifdef SHADOWCSM0
uniform mat4 lightMatrix0[SHADOWCSMNUM_CASCADES0];uniform float viewFrustumZ0[SHADOWCSMNUM_CASCADES0];uniform float frustumLengths0[SHADOWCSMNUM_CASCADES0];uniform float cascadeBlendFactor0;
#if defined(SHADOWPCSS0)
uniform highp sampler2DArrayShadow shadowTexture0;uniform highp sampler2DArray depthTexture0;uniform vec2 lightSizeUVCorrection0[SHADOWCSMNUM_CASCADES0];uniform float depthCorrection0[SHADOWCSMNUM_CASCADES0];uniform float penumbraDarkness0;
#elif defined(SHADOWPCF0)
uniform highp sampler2DArrayShadow shadowTexture0;
#else
uniform highp sampler2DArray shadowTexture0;
#endif
#ifdef SHADOWCSMDEBUG0
const vec3 vCascadeColorsMultiplier0[8]=vec3[8]
(
vec3 ( 1.5,0.0,0.0 ),
vec3 ( 0.0,1.5,0.0 ),
vec3 ( 0.0,0.0,5.5 ),
vec3 ( 1.5,0.0,5.5 ),
vec3 ( 1.5,1.5,0.0 ),
vec3 ( 1.0,1.0,1.0 ),
vec3 ( 0.0,1.0,5.5 ),
vec3 ( 0.5,3.5,0.75 )
);vec3 shadowDebug0;
#endif
#ifdef SHADOWCSMUSESHADOWMAXZ0
int index0=-1;
#else
int index0=SHADOWCSMNUM_CASCADES0-1;
#endif
float diff0=0.;
#elif defined(SHADOWCUBE0)
uniform samplerCube shadowTexture0; 
#else
in vec4 vPositionFromLight0;in float vDepthMetric0;
#if defined(SHADOWPCSS0)
uniform highp sampler2DShadow shadowTexture0;uniform highp sampler2D depthTexture0;
#elif defined(SHADOWPCF0)
uniform highp sampler2DShadow shadowTexture0;
#else
uniform sampler2D shadowTexture0;
#endif
uniform mat4 lightMatrix0;
#endif
#endif
#endif

#ifdef LIGHT1
uniform Light1
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT1
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT1)
vec4 vLightFalloff;
#elif defined(HEMILIGHT1)
vec3 vLightGround;
#elif defined(CLUSTLIGHT1)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light1;
#ifdef IESLIGHTTEXTURE1
uniform sampler2D iesLightTexture1;
#endif
#ifdef RECTAREALIGHTEMISSIONTEXTURE1
uniform sampler2D rectAreaLightEmissionTexture1;
#endif
#ifdef PROJECTEDLIGHTTEXTURE1
uniform mat4 textureProjectionMatrix1;uniform sampler2D projectionLightTexture1;
#endif
#ifdef CLUSTLIGHT1
uniform sampler2D lightDataTexture1;uniform highp sampler2D tileMaskTexture1;
#endif
#ifdef SHADOW1
#ifdef SHADOWCSM1
uniform mat4 lightMatrix1[SHADOWCSMNUM_CASCADES1];uniform float viewFrustumZ1[SHADOWCSMNUM_CASCADES1];uniform float frustumLengths1[SHADOWCSMNUM_CASCADES1];uniform float cascadeBlendFactor1;in vec4 vPositionFromLight1[SHADOWCSMNUM_CASCADES1];in float vDepthMetric1[SHADOWCSMNUM_CASCADES1];in vec4 vPositionFromCamera1;
#if defined(SHADOWPCSS1)
uniform highp sampler2DArrayShadow shadowTexture1;uniform highp sampler2DArray depthTexture1;uniform vec2 lightSizeUVCorrection1[SHADOWCSMNUM_CASCADES1];uniform float depthCorrection1[SHADOWCSMNUM_CASCADES1];uniform float penumbraDarkness1;
#elif defined(SHADOWPCF1)
uniform highp sampler2DArrayShadow shadowTexture1;
#else
uniform highp sampler2DArray shadowTexture1;
#endif
#ifdef SHADOWCSMDEBUG1
const vec3 vCascadeColorsMultiplier1[8]=vec3[8]
(
vec3 ( 1.5,0.0,0.0 ),
vec3 ( 0.0,1.5,0.0 ),
vec3 ( 0.0,0.0,5.5 ),
vec3 ( 1.5,0.0,5.5 ),
vec3 ( 1.5,1.5,0.0 ),
vec3 ( 1.0,1.0,1.0 ),
vec3 ( 0.0,1.0,5.5 ),
vec3 ( 0.5,3.5,0.75 )
);vec3 shadowDebug1;
#endif
#ifdef SHADOWCSMUSESHADOWMAXZ1
int index1=-1;
#else
int index1=SHADOWCSMNUM_CASCADES1-1;
#endif
float diff1=0.;
#elif defined(SHADOWCUBE1)
uniform samplerCube shadowTexture1; 
#else
in vec4 vPositionFromLight1;in float vDepthMetric1;
#if defined(SHADOWPCSS1)
uniform highp sampler2DShadow shadowTexture1;uniform highp sampler2D depthTexture1;
#elif defined(SHADOWPCF1)
uniform highp sampler2DShadow shadowTexture1;
#else
uniform sampler2D shadowTexture1;
#endif
uniform mat4 lightMatrix1;
#endif
#endif
#endif

#ifdef LIGHT2
uniform Light2
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT2
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT2)
vec4 vLightFalloff;
#elif defined(HEMILIGHT2)
vec3 vLightGround;
#elif defined(CLUSTLIGHT2)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light2;
#ifdef IESLIGHTTEXTURE2
uniform sampler2D iesLightTexture2;
#endif
#ifdef RECTAREALIGHTEMISSIONTEXTURE2
uniform sampler2D rectAreaLightEmissionTexture2;
#endif
#ifdef PROJECTEDLIGHTTEXTURE2
uniform mat4 textureProjectionMatrix2;uniform sampler2D projectionLightTexture2;
#endif
#ifdef CLUSTLIGHT2
uniform sampler2D lightDataTexture2;uniform highp sampler2D tileMaskTexture2;
#endif
#ifdef SHADOW2
#ifdef SHADOWCSM2
uniform mat4 lightMatrix2[SHADOWCSMNUM_CASCADES2];uniform float viewFrustumZ2[SHADOWCSMNUM_CASCADES2];uniform float frustumLengths2[SHADOWCSMNUM_CASCADES2];uniform float cascadeBlendFactor2;in vec4 vPositionFromLight2[SHADOWCSMNUM_CASCADES2];in float vDepthMetric2[SHADOWCSMNUM_CASCADES2];in vec4 vPositionFromCamera2;
#if defined(SHADOWPCSS2)
uniform highp sampler2DArrayShadow shadowTexture2;uniform highp sampler2DArray depthTexture2;uniform vec2 lightSizeUVCorrection2[SHADOWCSMNUM_CASCADES2];uniform float depthCorrection2[SHADOWCSMNUM_CASCADES2];uniform float penumbraDarkness2;
#elif defined(SHADOWPCF2)
uniform highp sampler2DArrayShadow shadowTexture2;
#else
uniform highp sampler2DArray shadowTexture2;
#endif
#ifdef SHADOWCSMDEBUG2
const vec3 vCascadeColorsMultiplier2[8]=vec3[8]
(
vec3 ( 1.5,0.0,0.0 ),
vec3 ( 0.0,1.5,0.0 ),
vec3 ( 0.0,0.0,5.5 ),
vec3 ( 1.5,0.0,5.5 ),
vec3 ( 1.5,1.5,0.0 ),
vec3 ( 1.0,1.0,1.0 ),
vec3 ( 0.0,1.0,5.5 ),
vec3 ( 0.5,3.5,0.75 )
);vec3 shadowDebug2;
#endif
#ifdef SHADOWCSMUSESHADOWMAXZ2
int index2=-1;
#else
int index2=SHADOWCSMNUM_CASCADES2-1;
#endif
float diff2=0.;
#elif defined(SHADOWCUBE2)
uniform samplerCube shadowTexture2; 
#else
in vec4 vPositionFromLight2;in float vDepthMetric2;
#if defined(SHADOWPCSS2)
uniform highp sampler2DShadow shadowTexture2;uniform highp sampler2D depthTexture2;
#elif defined(SHADOWPCF2)
uniform highp sampler2DShadow shadowTexture2;
#else
uniform sampler2D shadowTexture2;
#endif
uniform mat4 lightMatrix2;
#endif
#endif
#endif

#ifdef LIGHT3
uniform Light3
{vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;
#ifdef SPOTLIGHT3
vec4 vLightDirection;vec4 vLightFalloff;
#elif defined(POINTLIGHT3)
vec4 vLightFalloff;
#elif defined(HEMILIGHT3)
vec3 vLightGround;
#elif defined(CLUSTLIGHT3)
vec2 vSliceData;vec2 vSliceRanges[CLUSTLIGHT_SLICES];
#endif
#if defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec4 vLightWidth;vec4 vLightHeight;
#endif
vec4 shadowsInfo;vec2 depthValues;} light3;
#ifdef IESLIGHTTEXTURE3
uniform sampler2D iesLightTexture3;
#endif
#ifdef RECTAREALIGHTEMISSIONTEXTURE3
uniform sampler2D rectAreaLightEmissionTexture3;
#endif
#ifdef PROJECTEDLIGHTTEXTURE3
uniform mat4 textureProjectionMatrix3;uniform sampler2D projectionLightTexture3;
#endif
#ifdef CLUSTLIGHT3
uniform sampler2D lightDataTexture3;uniform highp sampler2D tileMaskTexture3;
#endif
#ifdef SHADOW3
#ifdef SHADOWCSM3
uniform mat4 lightMatrix3[SHADOWCSMNUM_CASCADES3];uniform float viewFrustumZ3[SHADOWCSMNUM_CASCADES3];uniform float frustumLengths3[SHADOWCSMNUM_CASCADES3];uniform float cascadeBlendFactor3;in vec4 vPositionFromLight3[SHADOWCSMNUM_CASCADES3];in float vDepthMetric3[SHADOWCSMNUM_CASCADES3];in vec4 vPositionFromCamera3;
#if defined(SHADOWPCSS3)
uniform highp sampler2DArrayShadow shadowTexture3;uniform highp sampler2DArray depthTexture3;uniform vec2 lightSizeUVCorrection3[SHADOWCSMNUM_CASCADES3];uniform float depthCorrection3[SHADOWCSMNUM_CASCADES3];uniform float penumbraDarkness3;
#elif defined(SHADOWPCF3)
uniform highp sampler2DArrayShadow shadowTexture3;
#else
uniform highp sampler2DArray shadowTexture3;
#endif
#ifdef SHADOWCSMDEBUG3
const vec3 vCascadeColorsMultiplier3[8]=vec3[8]
(
vec3 ( 1.5,0.0,0.0 ),
vec3 ( 0.0,1.5,0.0 ),
vec3 ( 0.0,0.0,5.5 ),
vec3 ( 1.5,0.0,5.5 ),
vec3 ( 1.5,1.5,0.0 ),
vec3 ( 1.0,1.0,1.0 ),
vec3 ( 0.0,1.0,5.5 ),
vec3 ( 0.5,3.5,0.75 )
);vec3 shadowDebug3;
#endif
#ifdef SHADOWCSMUSESHADOWMAXZ3
int index3=-1;
#else
int index3=SHADOWCSMNUM_CASCADES3-1;
#endif
float diff3=0.;
#elif defined(SHADOWCUBE3)
uniform samplerCube shadowTexture3; 
#else
in vec4 vPositionFromLight3;in float vDepthMetric3;
#if defined(SHADOWPCSS3)
uniform highp sampler2DShadow shadowTexture3;uniform highp sampler2D depthTexture3;
#elif defined(SHADOWPCF3)
uniform highp sampler2DShadow shadowTexture3;
#else
uniform sampler2D shadowTexture3;
#endif
uniform mat4 lightMatrix3;
#endif
#endif
#endif


struct lightingInfo
{vec3 diffuse;
#ifdef SPECULARTERM
vec3 specular;
#endif
#ifdef NDOTL
float ndl;
#endif
};lightingInfo computeLighting(vec3 viewDirectionW,vec3 vNormal,vec4 lightData,vec3 diffuseColor,vec3 specularColor,float range,float glossiness) {lightingInfo result;vec3 lightVectorW;float attenuation=1.0;if (lightData.w==0.)
{vec3 direction=lightData.xyz-vPositionW;
#if defined(SKIP_OUT_OF_RANGE_LIGHTING) && !defined(NDOTL)
if (dot(direction,direction)>=range*range) {result.diffuse=vec3(0.);
#ifdef SPECULARTERM
result.specular=vec3(0.);
#endif
return result;}
#endif
attenuation=max(0.,1.0-length(direction)/range);lightVectorW=normalize(direction);}
else
{lightVectorW=normalize(-lightData.xyz);}
float ndl=max(0.,dot(vNormal,lightVectorW));
#ifdef NDOTL
result.ndl=ndl;
#endif
result.diffuse=ndl*diffuseColor*attenuation;
#ifdef SPECULARTERM
vec3 angleW=normalize(viewDirectionW+lightVectorW);float specComp=max(0.,dot(vNormal,angleW));specComp=pow(specComp,max(1.,glossiness));result.specular=specComp*specularColor*attenuation;
#endif
return result;}
float getAttenuation(float cosAngle,float exponent) {return max(0.,pow(cosAngle,exponent));}
float getIESAttenuation(float cosAngle,sampler2D iesLightSampler) {float angle=acos(cosAngle)/PI;return texture(iesLightSampler,vec2(angle,0.)).r;}
lightingInfo basicSpotLighting(vec3 viewDirectionW,vec3 lightVectorW,vec3 vNormal,float attenuation,vec3 diffuseColor,vec3 specularColor,float glossiness) {lightingInfo result; 
float ndl=max(0.,dot(vNormal,lightVectorW));
#ifdef NDOTL
result.ndl=ndl;
#endif
result.diffuse=ndl*diffuseColor*attenuation;
#ifdef SPECULARTERM
vec3 angleW=normalize(viewDirectionW+lightVectorW);float specComp=max(0.,dot(vNormal,angleW));specComp=pow(specComp,max(1.,glossiness));result.specular=specComp*specularColor*attenuation;
#endif
return result;}
lightingInfo computeIESSpotLighting(vec3 viewDirectionW,vec3 vNormal,vec4 lightData,vec4 lightDirection,vec3 diffuseColor,vec3 specularColor,float range,float glossiness,sampler2D iesLightSampler) { 
vec3 direction=lightData.xyz-vPositionW;
#if defined(SKIP_OUT_OF_RANGE_LIGHTING) && !defined(NDOTL)
if (dot(direction,direction)>=range*range) {lightingInfo result;result.diffuse=vec3(0.);
#ifdef SPECULARTERM
result.specular=vec3(0.);
#endif
return result;}
#endif
vec3 lightVectorW=normalize(direction);float attenuation=max(0.,1.0-length(direction)/range);float dotProduct=dot(lightDirection.xyz,-lightVectorW);float cosAngle=max(0.,dotProduct);if (cosAngle>=lightDirection.w)
{ 
attenuation*=getIESAttenuation(dotProduct,iesLightSampler);return basicSpotLighting(viewDirectionW,lightVectorW,vNormal,attenuation,diffuseColor,specularColor,glossiness);}
lightingInfo result;result.diffuse=vec3(0.);
#ifdef SPECULARTERM
result.specular=vec3(0.);
#endif
#ifdef NDOTL
result.ndl=0.;
#endif
return result;}
lightingInfo computeSpotLighting(vec3 viewDirectionW,vec3 vNormal,vec4 lightData,vec4 lightDirection,vec3 diffuseColor,vec3 specularColor,float range,float glossiness) {vec3 direction=lightData.xyz-vPositionW;
#if defined(SKIP_OUT_OF_RANGE_LIGHTING) && !defined(NDOTL)
if (dot(direction,direction)>=range*range) {lightingInfo result;result.diffuse=vec3(0.);
#ifdef SPECULARTERM
result.specular=vec3(0.);
#endif
return result;}
#endif
vec3 lightVectorW=normalize(direction);float attenuation=max(0.,1.0-length(direction)/range);float cosAngle=max(0.,dot(lightDirection.xyz,-lightVectorW));if (cosAngle>=lightDirection.w)
{ 
attenuation*=getAttenuation(cosAngle,lightData.w);return basicSpotLighting(viewDirectionW,lightVectorW,vNormal,attenuation,diffuseColor,specularColor,glossiness);}
lightingInfo result;result.diffuse=vec3(0.);
#ifdef SPECULARTERM
result.specular=vec3(0.);
#endif
#ifdef NDOTL
result.ndl=0.;
#endif
return result;}
lightingInfo computeHemisphericLighting(vec3 viewDirectionW,vec3 vNormal,vec4 lightData,vec3 diffuseColor,vec3 specularColor,vec3 groundColor,float glossiness) {lightingInfo result;float ndl=dot(vNormal,lightData.xyz)*0.5+0.5;
#ifdef NDOTL
result.ndl=ndl;
#endif
result.diffuse=mix(groundColor,diffuseColor,ndl);
#ifdef SPECULARTERM
vec3 angleW=normalize(viewDirectionW+lightData.xyz);float specComp=max(0.,dot(vNormal,angleW));specComp=pow(specComp,max(1.,glossiness));result.specular=specComp*specularColor;
#endif
return result;}
#define inline
vec3 computeProjectionTextureDiffuseLighting(sampler2D projectionLightSampler,mat4 textureProjectionMatrix,vec3 posW){vec4 strq=textureProjectionMatrix*vec4(posW,1.0);strq/=strq.w;vec3 textureColor=texture(projectionLightSampler,strq.xy).rgb;return textureColor;}
#if defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
vec2 LTCUv( const in vec3 N,const in vec3 V,const in float roughness ) {const float LUTSIZE=64.0;const float LUTSCALE=( LUTSIZE-1.0 )/LUTSIZE;const float LUTBIAS=0.5/LUTSIZE;float dotNV=saturate( dot( N,V ) );vec2 uv=vec2( roughness,sqrt( 1.0-dotNV ) );uv=uv*LUTSCALE+LUTBIAS;return uv;}
float LTCClippedSphereFormFactor( const in vec3 f ) {float l=length( f );return max( ( l*l+f.z )/( l+1.0 ),0.0 );}
vec3 LTCEdgeVectorFormFactor( const in vec3 v1,const in vec3 v2 ) {float x=dot( v1,v2 );float y=abs( x );float a=0.8543985+( 0.4965155+0.0145206*y )*y;float b=3.4175940+( 4.1616724+y )*y;float v=a/b;float thetaSintheta=0.0;if( x>0.0 )
{thetaSintheta=v;}
else
{thetaSintheta=0.5*inversesqrt( max( 1.0-x*x,1e-7 ) )-v;}
return cross( v1,v2 )*thetaSintheta;}
vec3 LTCEvaluate( const in vec3 N,const in vec3 V,const in vec3 P,const in mat3 mInv,const in vec3 rectCoords[ 4 ] ) {vec3 v1=rectCoords[ 1 ]-rectCoords[ 0 ];vec3 v2=rectCoords[ 3 ]-rectCoords[ 0 ];vec3 lightNormal=cross( v1,v2 );if( dot( lightNormal,P-rectCoords[ 0 ] )<0.0 ) return vec3( 0.0 );vec3 T1,T2;T1=normalize( V-N*dot( V,N ) );T2=- cross( N,T1 ); 
mat3 mat=mInv*transposeMat3( mat3( T1,T2,N ) );vec3 coords[ 4 ];coords[ 0 ]=mat*( rectCoords[ 0 ]-P );coords[ 1 ]=mat*( rectCoords[ 1 ]-P );coords[ 2 ]=mat*( rectCoords[ 2 ]-P );coords[ 3 ]=mat*( rectCoords[ 3 ]-P );coords[ 0 ]=normalize( coords[ 0 ] );coords[ 1 ]=normalize( coords[ 1 ] );coords[ 2 ]=normalize( coords[ 2 ] );coords[ 3 ]=normalize( coords[ 3 ] );vec3 vectorFormFactor=vec3( 0.0 );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 0 ],coords[ 1 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 1 ],coords[ 2 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 2 ],coords[ 3 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 3 ],coords[ 0 ] );float result=LTCClippedSphereFormFactor( vectorFormFactor );return vec3( result );}
vec3 FetchDiffuseFilteredTexture(sampler2D texLightFiltered,vec3 p1_,vec3 p2_,vec3 p3_,vec3 p4_)
{vec3 V1=p2_-p1_;vec3 V2=p4_-p1_;vec3 planeOrtho=(cross(V1,V2));float planeAreaSquared=dot(planeOrtho,planeOrtho);float planeDistxPlaneArea=dot(planeOrtho,p1_);vec3 P=planeDistxPlaneArea*planeOrtho/planeAreaSquared-p1_;float dot_V1_V2=dot(V1,V2);float inv_dot_V1_V1=1.0/dot(V1,V1);vec3 V2_=V2-V1*dot_V1_V2*inv_dot_V1_V1;vec2 Puv;Puv.y=dot(V2_,P)/dot(V2_,V2_);Puv.x=dot(V1,P)*inv_dot_V1_V1-dot_V1_V2*inv_dot_V1_V1*Puv.y ;float d=abs(planeDistxPlaneArea)/pow(planeAreaSquared,0.75);float sampleLOD=log(2048.0*d)/log(3.0);vec2 sampleUV=vec2(0.125,0.125)+(vec2(0.75)*Puv);sampleUV.x=1.0-sampleUV.x;return textureLod(texLightFiltered,sampleUV,sampleLOD).rgb;}
vec3 LTCEvaluateWithEmission( const in vec3 N,const in vec3 V,const in vec3 P,const in mat3 mInv,const in vec3 rectCoords[ 4 ],const in sampler2D texFilteredMap ) {vec3 v1=rectCoords[ 1 ]-rectCoords[ 0 ];vec3 v2=rectCoords[ 3 ]-rectCoords[ 0 ];vec3 lightNormal=cross( v1,v2 );if( dot( lightNormal,P-rectCoords[ 0 ] )<0.0 ) return vec3( 0.0 );vec3 T1,T2;T1=normalize( V-N*dot( V,N ) );T2=- cross( N,T1 ); 
mat3 mat=mInv*transposeMat3( mat3( T1,T2,N ) );vec3 coords[ 4 ];coords[ 0 ]=mat*( rectCoords[ 0 ]-P );coords[ 1 ]=mat*( rectCoords[ 1 ]-P );coords[ 2 ]=mat*( rectCoords[ 2 ]-P );coords[ 3 ]=mat*( rectCoords[ 3 ]-P );vec3 textureLight=FetchDiffuseFilteredTexture(texFilteredMap,coords[0],coords[1],coords[2],coords[3]);coords[ 0 ]=normalize( coords[ 0 ] );coords[ 1 ]=normalize( coords[ 1 ] );coords[ 2 ]=normalize( coords[ 2 ] );coords[ 3 ]=normalize( coords[ 3 ] );vec3 vectorFormFactor=vec3( 0.0 );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 0 ],coords[ 1 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 1 ],coords[ 2 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 2 ],coords[ 3 ] );vectorFormFactor+=LTCEdgeVectorFormFactor( coords[ 3 ],coords[ 0 ] );float result=LTCClippedSphereFormFactor( vectorFormFactor );return vec3( result )*textureLight;}
struct areaLightData
{vec3 Diffuse;vec3 Specular;vec4 Fresnel;};
#define inline
areaLightData computeAreaLightSpecularDiffuseFresnel(const in sampler2D ltc1,const in sampler2D ltc2,const in vec3 viewDir,const in vec3 normal,const in vec3 position,const in vec3 lightPos,const in vec3 halfWidth,const in vec3 halfHeight,const in float roughness) 
{areaLightData result;vec3 rectCoords[ 4 ];rectCoords[ 0 ]=lightPos+halfWidth-halfHeight; 
rectCoords[ 1 ]=lightPos-halfWidth-halfHeight;rectCoords[ 2 ]=lightPos-halfWidth+halfHeight;rectCoords[ 3 ]=lightPos+halfWidth+halfHeight;
#ifdef SPECULARTERM
vec2 uv=LTCUv( normal,viewDir,roughness );vec4 t1=texture( ltc1,uv );vec4 t2=texture( ltc2,uv );mat3 mInv=mat3(
vec3( t1.x,0,t1.y ),
vec3( 0,1, 0 ),
vec3( t1.z,0,t1.w )
);result.Specular=LTCEvaluate( normal,viewDir,position,mInv,rectCoords );result.Fresnel=t2;
#endif
result.Diffuse=LTCEvaluate( normal,viewDir,position,mat3( 1.0 ),rectCoords );return result;}
#define inline
areaLightData computeAreaLightSpecularDiffuseFresnelWithEmission(const in sampler2D ltc1,const in sampler2D ltc2,const in sampler2D texFilteredMap,const in vec3 viewDir,const in vec3 normal,const in vec3 position,const in vec3 lightPos,const in vec3 halfWidth,const in vec3 halfHeight,const in float roughness) 
{areaLightData result;vec3 rectCoords[ 4 ];rectCoords[ 0 ]=lightPos+halfWidth-halfHeight; 
rectCoords[ 1 ]=lightPos-halfWidth-halfHeight;rectCoords[ 2 ]=lightPos-halfWidth+halfHeight;rectCoords[ 3 ]=lightPos+halfWidth+halfHeight;
#ifdef SPECULARTERM
vec2 uv=LTCUv( normal,viewDir,roughness );vec4 t1=texture( ltc1,uv );vec4 t2=texture( ltc2,uv );mat3 mInv=mat3(
vec3( t1.x,0,t1.y ),
vec3( 0,1, 0 ),
vec3( t1.z,0,t1.w )
);result.Specular=LTCEvaluateWithEmission( normal,viewDir,position,mInv,rectCoords,texFilteredMap );result.Fresnel=t2;
#endif
result.Diffuse=LTCEvaluateWithEmission( normal,viewDir,position,mat3( 1.0 ),rectCoords,texFilteredMap );return result;}
uniform sampler2D areaLightsLTC1Sampler;uniform sampler2D areaLightsLTC2Sampler;
#define inline
lightingInfo computeAreaLighting(sampler2D ltc1,sampler2D ltc2,vec3 viewDirectionW,vec3 vNormal,vec3 vPosition,vec3 lightPosition,vec3 halfWidth,vec3 halfHeight,vec3 diffuseColor,vec3 specularColor,float roughness) 
{lightingInfo result;areaLightData data=computeAreaLightSpecularDiffuseFresnel(ltc1,ltc2,viewDirectionW,vNormal,vPosition,lightPosition,halfWidth,halfHeight,roughness);
#ifdef SPECULARTERM
vec3 fresnel=( specularColor*data.Fresnel.x+( vec3( 1.0 )-specularColor )*data.Fresnel.y );result.specular+=specularColor*fresnel*data.Specular;
#endif
result.diffuse+=diffuseColor*data.Diffuse;return result;}
lightingInfo computeAreaLightingWithTexture(sampler2D ltc1,sampler2D ltc2,sampler2D emissionTexture,vec3 viewDirectionW,vec3 vNormal,vec3 vPosition,vec3 lightPosition,vec3 halfWidth,vec3 halfHeight,vec3 diffuseColor,vec3 specularColor,float roughness) 
{lightingInfo result;areaLightData data=computeAreaLightSpecularDiffuseFresnelWithEmission(ltc1,ltc2,emissionTexture,viewDirectionW,vNormal,vPosition,lightPosition,halfWidth,halfHeight,roughness);
#ifdef SPECULARTERM
vec3 fresnel=( specularColor*data.Fresnel.x+( vec3( 1.0 )-specularColor )*data.Fresnel.y );result.specular+=specularColor*fresnel*data.Specular;
#endif
result.diffuse+=diffuseColor*data.Diffuse;return result;}
#endif
#if defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
struct ClusteredLight {vec4 vLightData;vec4 vLightDiffuse;vec4 vLightSpecular;vec4 vLightDirection;vec4 vLightFalloff;};
#define inline
ClusteredLight getClusteredLight(sampler2D lightDataTexture,int index) {return ClusteredLight(
texelFetch(lightDataTexture,ivec2(0,index),0),
texelFetch(lightDataTexture,ivec2(1,index),0),
texelFetch(lightDataTexture,ivec2(2,index),0),
texelFetch(lightDataTexture,ivec2(3,index),0),
texelFetch(lightDataTexture,ivec2(4,index),0)
);}
int getClusteredSliceIndex(vec2 sliceData,float viewDepth) {return int(log(viewDepth)*sliceData.x+sliceData.y);}

#define inline
lightingInfo computeClusteredLighting(
sampler2D lightDataTexture,
sampler2D tileMaskTexture,
vec3 viewDirectionW,
vec3 vNormal,
vec4 lightData,
ivec2 sliceRange,
float glossiness
) {lightingInfo result;ivec2 tilePosition=ivec2(gl_FragCoord.xy*lightData.xy);int maskHeight=int(lightData.z);tilePosition.y=min(tilePosition.y,maskHeight-1);ivec2 batchRange=sliceRange/CLUSTLIGHT_BATCH;int batchOffset=batchRange.x*CLUSTLIGHT_BATCH;tilePosition.y+=maskHeight*batchRange.x;for (int i=batchRange.x; i<=batchRange.y; i+=1) {uint mask=uint(texelFetch(tileMaskTexture,tilePosition,0).r);tilePosition.y+=maskHeight;int maskOffset=max(sliceRange.x-batchOffset,0);int maskWidth=min(sliceRange.y-batchOffset+1,CLUSTLIGHT_BATCH);mask=extractBits(mask,maskOffset,maskWidth);while (mask != 0u) {uint bit=mask & -mask;mask ^= bit;int position=onlyBitPosition(bit);ClusteredLight light=getClusteredLight(lightDataTexture,batchOffset+maskOffset+position);lightingInfo info;if (light.vLightDirection.w<0.0) {info=computeLighting(viewDirectionW,vNormal,light.vLightData,light.vLightDiffuse.rgb,light.vLightSpecular.rgb,light.vLightDiffuse.a,glossiness);} else {info=computeSpotLighting(viewDirectionW,vNormal,light.vLightData,light.vLightDirection,light.vLightDiffuse.rgb,light.vLightSpecular.rgb,light.vLightDiffuse.a,glossiness);}
result.diffuse+=info.diffuse;
#ifdef SPECULARTERM
result.specular+=info.specular;
#endif
}
batchOffset+=CLUSTLIGHT_BATCH;}
return result;}
#endif

#ifdef SHADOWS
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
#define TEXTUREFUNC(s,c,l) textureLod(s,c,l)
#else
#define TEXTUREFUNC(s,c,b) texture(s,c,b)
#endif
#ifndef SHADOWFLOAT
float unpack(vec4 color)
{const vec4 bit_shift=vec4(1.0/(255.0*255.0*255.0),1.0/(255.0*255.0),1.0/255.0,1.0);return dot(color,bit_shift);}
#endif
float computeFallOff(float value,vec2 clipSpace,float frustumEdgeFalloff)
{float mask=smoothstep(1.0-frustumEdgeFalloff,1.00000012,clamp(dot(clipSpace,clipSpace),0.,1.));return mix(value,1.0,mask);}
#define inline
float computeShadowCube(vec3 worldPos,vec3 lightPosition,samplerCube shadowSampler,float darkness,vec2 depthValues)
{vec3 directionToLight=worldPos-lightPosition;float depth=length(directionToLight);depth=(depth+depthValues.x)/(depthValues.y);depth=clamp(depth,0.,1.0);directionToLight=normalize(directionToLight);directionToLight.y=-directionToLight.y;
#ifndef SHADOWFLOAT
float shadow=unpack(texture(shadowSampler,directionToLight));
#else
float shadow=texture(shadowSampler,directionToLight).x;
#endif
return depth>shadow ? darkness : 1.0;}
#define inline
float computeShadowWithPoissonSamplingCube(vec3 worldPos,vec3 lightPosition,samplerCube shadowSampler,float mapSize,float darkness,vec2 depthValues)
{vec3 directionToLight=worldPos-lightPosition;float depth=length(directionToLight);depth=(depth+depthValues.x)/(depthValues.y);depth=clamp(depth,0.,1.0);directionToLight=normalize(directionToLight);directionToLight.y=-directionToLight.y;float visibility=1.;vec3 poissonDisk[4];poissonDisk[0]=vec3(-1.0,1.0,-1.0);poissonDisk[1]=vec3(1.0,-1.0,-1.0);poissonDisk[2]=vec3(-1.0,-1.0,-1.0);poissonDisk[3]=vec3(1.0,-1.0,1.0);
#ifndef SHADOWFLOAT
if (unpack(texture(shadowSampler,directionToLight+poissonDisk[0]*mapSize))<depth) visibility-=0.25;if (unpack(texture(shadowSampler,directionToLight+poissonDisk[1]*mapSize))<depth) visibility-=0.25;if (unpack(texture(shadowSampler,directionToLight+poissonDisk[2]*mapSize))<depth) visibility-=0.25;if (unpack(texture(shadowSampler,directionToLight+poissonDisk[3]*mapSize))<depth) visibility-=0.25;
#else
if (texture(shadowSampler,directionToLight+poissonDisk[0]*mapSize).x<depth) visibility-=0.25;if (texture(shadowSampler,directionToLight+poissonDisk[1]*mapSize).x<depth) visibility-=0.25;if (texture(shadowSampler,directionToLight+poissonDisk[2]*mapSize).x<depth) visibility-=0.25;if (texture(shadowSampler,directionToLight+poissonDisk[3]*mapSize).x<depth) visibility-=0.25;
#endif
return min(1.0,visibility+darkness);}
#define inline
float computeShadowWithESMCube(vec3 worldPos,vec3 lightPosition,samplerCube shadowSampler,float darkness,float depthScale,vec2 depthValues)
{vec3 directionToLight=worldPos-lightPosition;float depth=length(directionToLight);depth=(depth+depthValues.x)/(depthValues.y);float shadowPixelDepth=clamp(depth,0.,1.0);directionToLight=normalize(directionToLight);directionToLight.y=-directionToLight.y;
#ifndef SHADOWFLOAT
float shadowMapSample=unpack(texture(shadowSampler,directionToLight));
#else
float shadowMapSample=texture(shadowSampler,directionToLight).x;
#endif
float esm=1.0-clamp(exp(min(87.,depthScale*shadowPixelDepth))*shadowMapSample,0.,1.-darkness);return esm;}
#define inline
float computeShadowWithCloseESMCube(vec3 worldPos,vec3 lightPosition,samplerCube shadowSampler,float darkness,float depthScale,vec2 depthValues)
{vec3 directionToLight=worldPos-lightPosition;float depth=length(directionToLight);depth=(depth+depthValues.x)/(depthValues.y);float shadowPixelDepth=clamp(depth,0.,1.0);directionToLight=normalize(directionToLight);directionToLight.y=-directionToLight.y;
#ifndef SHADOWFLOAT
float shadowMapSample=unpack(texture(shadowSampler,directionToLight));
#else
float shadowMapSample=texture(shadowSampler,directionToLight).x;
#endif
float esm=clamp(exp(min(87.,-depthScale*(shadowPixelDepth-shadowMapSample))),darkness,1.);return esm;}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
#define inline
float computeShadowCSM(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArray shadowSampler,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);vec3 uvLayer=vec3(uv.x,uv.y,layer);float shadowPixelDepth=clamp(depthMetric,0.,1.0);
#ifndef SHADOWFLOAT
float shadow=unpack(texture(shadowSampler,uvLayer));
#else
float shadow=texture(shadowSampler,uvLayer).x;
#endif
return shadowPixelDepth>shadow ? computeFallOff(darkness,clipSpace.xy,frustumEdgeFalloff) : 1.;}
#endif
#define inline
float computeShadow(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);if (uv.x<0. || uv.x>1.0 || uv.y<0. || uv.y>1.0)
{return 1.0;}
else
{float shadowPixelDepth=clamp(depthMetric,0.,1.0);
#ifndef SHADOWFLOAT
float shadow=unpack(TEXTUREFUNC(shadowSampler,uv,0.));
#else
float shadow=TEXTUREFUNC(shadowSampler,uv,0.).x;
#endif
return shadowPixelDepth>shadow ? computeFallOff(darkness,clipSpace.xy,frustumEdgeFalloff) : 1.;}}
#define inline
float computeShadowWithPoissonSampling(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float mapSize,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);if (uv.x<0. || uv.x>1.0 || uv.y<0. || uv.y>1.0)
{return 1.0;}
else
{float shadowPixelDepth=clamp(depthMetric,0.,1.0);float visibility=1.;vec2 poissonDisk[4];poissonDisk[0]=vec2(-0.94201624,-0.39906216);poissonDisk[1]=vec2(0.94558609,-0.76890725);poissonDisk[2]=vec2(-0.094184101,-0.92938870);poissonDisk[3]=vec2(0.34495938,0.29387760);
#ifndef SHADOWFLOAT
if (unpack(TEXTUREFUNC(shadowSampler,uv+poissonDisk[0]*mapSize,0.))<shadowPixelDepth) visibility-=0.25;if (unpack(TEXTUREFUNC(shadowSampler,uv+poissonDisk[1]*mapSize,0.))<shadowPixelDepth) visibility-=0.25;if (unpack(TEXTUREFUNC(shadowSampler,uv+poissonDisk[2]*mapSize,0.))<shadowPixelDepth) visibility-=0.25;if (unpack(TEXTUREFUNC(shadowSampler,uv+poissonDisk[3]*mapSize,0.))<shadowPixelDepth) visibility-=0.25;
#else
if (TEXTUREFUNC(shadowSampler,uv+poissonDisk[0]*mapSize,0.).x<shadowPixelDepth) visibility-=0.25;if (TEXTUREFUNC(shadowSampler,uv+poissonDisk[1]*mapSize,0.).x<shadowPixelDepth) visibility-=0.25;if (TEXTUREFUNC(shadowSampler,uv+poissonDisk[2]*mapSize,0.).x<shadowPixelDepth) visibility-=0.25;if (TEXTUREFUNC(shadowSampler,uv+poissonDisk[3]*mapSize,0.).x<shadowPixelDepth) visibility-=0.25;
#endif
return computeFallOff(min(1.0,visibility+darkness),clipSpace.xy,frustumEdgeFalloff);}}
#define inline
float computeShadowWithESM(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float darkness,float depthScale,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);if (uv.x<0. || uv.x>1.0 || uv.y<0. || uv.y>1.0)
{return 1.0;}
else
{float shadowPixelDepth=clamp(depthMetric,0.,1.0);
#ifndef SHADOWFLOAT
float shadowMapSample=unpack(TEXTUREFUNC(shadowSampler,uv,0.));
#else
float shadowMapSample=TEXTUREFUNC(shadowSampler,uv,0.).x;
#endif
float esm=1.0-clamp(exp(min(87.,depthScale*shadowPixelDepth))*shadowMapSample,0.,1.-darkness);return computeFallOff(esm,clipSpace.xy,frustumEdgeFalloff);}}
#define inline
float computeShadowWithCloseESM(vec4 vPositionFromLight,float depthMetric,sampler2D shadowSampler,float darkness,float depthScale,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec2 uv=0.5*clipSpace.xy+vec2(0.5);if (uv.x<0. || uv.x>1.0 || uv.y<0. || uv.y>1.0)
{return 1.0;}
else
{float shadowPixelDepth=clamp(depthMetric,0.,1.0); 
#ifndef SHADOWFLOAT
float shadowMapSample=unpack(TEXTUREFUNC(shadowSampler,uv,0.));
#else
float shadowMapSample=TEXTUREFUNC(shadowSampler,uv,0.).x;
#endif
float esm=clamp(exp(min(87.,-depthScale*(shadowPixelDepth-shadowMapSample))),darkness,1.);return computeFallOff(esm,clipSpace.xy,frustumEdgeFalloff);}}
#ifdef IS_NDC_HALF_ZRANGE
#define ZINCLIP clipSpace.z
#else
#define ZINCLIP uvDepth.z
#endif
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
#define SMALLEST_ABOVE_ZERO 1.1754943508e-38
#define GREATEST_LESS_THAN_ONE 0.99999994
#define DISABLE_UNIFORMITY_ANALYSIS
#define inline
float computeShadowWithCSMPCF1(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArrayShadow shadowSampler,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));
#ifdef USE_REVERSE_DEPTHBUFFER
uvDepth.z=clamp(ZINCLIP,SMALLEST_ABOVE_ZERO,1.);
#else
uvDepth.z=clamp(ZINCLIP,0.,GREATEST_LESS_THAN_ONE);
#endif
vec4 uvDepthLayer=vec4(uvDepth.x,uvDepth.y,layer,uvDepth.z);float shadow=texture(shadowSampler,uvDepthLayer);shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}
#define inline
float computeShadowWithCSMPCF3(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArrayShadow shadowSampler,vec2 shadowMapSizeAndInverse,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));
#ifdef USE_REVERSE_DEPTHBUFFER
uvDepth.z=clamp(ZINCLIP,SMALLEST_ABOVE_ZERO,1.);
#else
uvDepth.z=clamp(ZINCLIP,0.,GREATEST_LESS_THAN_ONE);
#endif
vec2 uv=uvDepth.xy*shadowMapSizeAndInverse.x; 
uv+=0.5; 
vec2 st=fract(uv); 
vec2 base_uv=floor(uv)-0.5; 
base_uv*=shadowMapSizeAndInverse.y; 
vec2 uvw0=3.-2.*st;vec2 uvw1=1.+2.*st;vec2 u=vec2((2.-st.x)/uvw0.x-1.,st.x/uvw1.x+1.)*shadowMapSizeAndInverse.y;vec2 v=vec2((2.-st.y)/uvw0.y-1.,st.y/uvw1.y+1.)*shadowMapSizeAndInverse.y;float shadow=0.;shadow+=uvw0.x*uvw0.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[0],v[0]),layer,uvDepth.z));shadow+=uvw1.x*uvw0.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[1],v[0]),layer,uvDepth.z));shadow+=uvw0.x*uvw1.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[0],v[1]),layer,uvDepth.z));shadow+=uvw1.x*uvw1.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[1],v[1]),layer,uvDepth.z));shadow=shadow/16.;shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}
#define inline
float computeShadowWithCSMPCF5(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArrayShadow shadowSampler,vec2 shadowMapSizeAndInverse,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));
#ifdef USE_REVERSE_DEPTHBUFFER
uvDepth.z=clamp(ZINCLIP,SMALLEST_ABOVE_ZERO,1.);
#else
uvDepth.z=clamp(ZINCLIP,0.,GREATEST_LESS_THAN_ONE);
#endif
vec2 uv=uvDepth.xy*shadowMapSizeAndInverse.x; 
uv+=0.5; 
vec2 st=fract(uv); 
vec2 base_uv=floor(uv)-0.5; 
base_uv*=shadowMapSizeAndInverse.y; 
vec2 uvw0=4.-3.*st;vec2 uvw1=vec2(7.);vec2 uvw2=1.+3.*st;vec3 u=vec3((3.-2.*st.x)/uvw0.x-2.,(3.+st.x)/uvw1.x,st.x/uvw2.x+2.)*shadowMapSizeAndInverse.y;vec3 v=vec3((3.-2.*st.y)/uvw0.y-2.,(3.+st.y)/uvw1.y,st.y/uvw2.y+2.)*shadowMapSizeAndInverse.y;float shadow=0.;shadow+=uvw0.x*uvw0.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[0],v[0]),layer,uvDepth.z));shadow+=uvw1.x*uvw0.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[1],v[0]),layer,uvDepth.z));shadow+=uvw2.x*uvw0.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[2],v[0]),layer,uvDepth.z));shadow+=uvw0.x*uvw1.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[0],v[1]),layer,uvDepth.z));shadow+=uvw1.x*uvw1.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[1],v[1]),layer,uvDepth.z));shadow+=uvw2.x*uvw1.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[2],v[1]),layer,uvDepth.z));shadow+=uvw0.x*uvw2.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[0],v[2]),layer,uvDepth.z));shadow+=uvw1.x*uvw2.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[1],v[2]),layer,uvDepth.z));shadow+=uvw2.x*uvw2.y*texture(shadowSampler,vec4(base_uv.xy+vec2(u[2],v[2]),layer,uvDepth.z));shadow=shadow/144.;shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}
#define inline
float computeShadowWithPCF1(vec4 vPositionFromLight,float depthMetric,highp sampler2DShadow shadowSampler,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));uvDepth.z=ZINCLIP;if (depthMetric<0.0 || depthMetric>1.0 || uvDepth.x<0. || uvDepth.x>1.0 || uvDepth.y<0. || uvDepth.y>1.0) {return 1.0;} else {float shadow=TEXTUREFUNC(shadowSampler,uvDepth,0.);shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}}
#define inline
float computeShadowWithPCF3(vec4 vPositionFromLight,float depthMetric,highp sampler2DShadow shadowSampler,vec2 shadowMapSizeAndInverse,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));uvDepth.z=ZINCLIP;if (depthMetric<0.0 || depthMetric>1.0 || uvDepth.x<0. || uvDepth.x>1.0 || uvDepth.y<0. || uvDepth.y>1.0) {return 1.0;} else {vec2 uv=uvDepth.xy*shadowMapSizeAndInverse.x; 
uv+=0.5; 
vec2 st=fract(uv); 
vec2 base_uv=floor(uv)-0.5; 
base_uv*=shadowMapSizeAndInverse.y; 
vec2 uvw0=3.-2.*st;vec2 uvw1=1.+2.*st;vec2 u=vec2((2.-st.x)/uvw0.x-1.,st.x/uvw1.x+1.)*shadowMapSizeAndInverse.y;vec2 v=vec2((2.-st.y)/uvw0.y-1.,st.y/uvw1.y+1.)*shadowMapSizeAndInverse.y;float shadow=0.;shadow+=uvw0.x*uvw0.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[0],v[0]),uvDepth.z),0.);shadow+=uvw1.x*uvw0.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[1],v[0]),uvDepth.z),0.);shadow+=uvw0.x*uvw1.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[0],v[1]),uvDepth.z),0.);shadow+=uvw1.x*uvw1.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[1],v[1]),uvDepth.z),0.);shadow=shadow/16.;shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}}
#define inline
float computeShadowWithPCF5(vec4 vPositionFromLight,float depthMetric,highp sampler2DShadow shadowSampler,vec2 shadowMapSizeAndInverse,float darkness,float frustumEdgeFalloff)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));uvDepth.z=ZINCLIP;if (depthMetric<0.0 || depthMetric>1.0 || uvDepth.x<0. || uvDepth.x>1.0 || uvDepth.y<0. || uvDepth.y>1.0) {return 1.0;} else {vec2 uv=uvDepth.xy*shadowMapSizeAndInverse.x; 
uv+=0.5; 
vec2 st=fract(uv); 
vec2 base_uv=floor(uv)-0.5; 
base_uv*=shadowMapSizeAndInverse.y; 
vec2 uvw0=4.-3.*st;vec2 uvw1=vec2(7.);vec2 uvw2=1.+3.*st;vec3 u=vec3((3.-2.*st.x)/uvw0.x-2.,(3.+st.x)/uvw1.x,st.x/uvw2.x+2.)*shadowMapSizeAndInverse.y;vec3 v=vec3((3.-2.*st.y)/uvw0.y-2.,(3.+st.y)/uvw1.y,st.y/uvw2.y+2.)*shadowMapSizeAndInverse.y;float shadow=0.;shadow+=uvw0.x*uvw0.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[0],v[0]),uvDepth.z),0.);shadow+=uvw1.x*uvw0.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[1],v[0]),uvDepth.z),0.);shadow+=uvw2.x*uvw0.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[2],v[0]),uvDepth.z),0.);shadow+=uvw0.x*uvw1.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[0],v[1]),uvDepth.z),0.);shadow+=uvw1.x*uvw1.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[1],v[1]),uvDepth.z),0.);shadow+=uvw2.x*uvw1.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[2],v[1]),uvDepth.z),0.);shadow+=uvw0.x*uvw2.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[0],v[2]),uvDepth.z),0.);shadow+=uvw1.x*uvw2.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[1],v[2]),uvDepth.z),0.);shadow+=uvw2.x*uvw2.y*TEXTUREFUNC(shadowSampler,vec3(base_uv.xy+vec2(u[2],v[2]),uvDepth.z),0.);shadow=shadow/144.;shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}}
const vec3 PoissonSamplers32[64]=vec3[64](
vec3(0.06407013,0.05409927,0.),
vec3(0.7366577,0.5789394,0.),
vec3(-0.6270542,-0.5320278,0.),
vec3(-0.4096107,0.8411095,0.),
vec3(0.6849564,-0.4990818,0.),
vec3(-0.874181,-0.04579735,0.),
vec3(0.9989998,0.0009880066,0.),
vec3(-0.004920578,-0.9151649,0.),
vec3(0.1805763,0.9747483,0.),
vec3(-0.2138451,0.2635818,0.),
vec3(0.109845,0.3884785,0.),
vec3(0.06876755,-0.3581074,0.),
vec3(0.374073,-0.7661266,0.),
vec3(0.3079132,-0.1216763,0.),
vec3(-0.3794335,-0.8271583,0.),
vec3(-0.203878,-0.07715034,0.),
vec3(0.5912697,0.1469799,0.),
vec3(-0.88069,0.3031784,0.),
vec3(0.5040108,0.8283722,0.),
vec3(-0.5844124,0.5494877,0.),
vec3(0.6017799,-0.1726654,0.),
vec3(-0.5554981,0.1559997,0.),
vec3(-0.3016369,-0.3900928,0.),
vec3(-0.5550632,-0.1723762,0.),
vec3(0.925029,0.2995041,0.),
vec3(-0.2473137,0.5538505,0.),
vec3(0.9183037,-0.2862392,0.),
vec3(0.2469421,0.6718712,0.),
vec3(0.3916397,-0.4328209,0.),
vec3(-0.03576927,-0.6220032,0.),
vec3(-0.04661255,0.7995201,0.),
vec3(0.4402924,0.3640312,0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.),
vec3(0.)
);const vec3 PoissonSamplers64[64]=vec3[64](
vec3(-0.613392,0.617481,0.),
vec3(0.170019,-0.040254,0.),
vec3(-0.299417,0.791925,0.),
vec3(0.645680,0.493210,0.),
vec3(-0.651784,0.717887,0.),
vec3(0.421003,0.027070,0.),
vec3(-0.817194,-0.271096,0.),
vec3(-0.705374,-0.668203,0.),
vec3(0.977050,-0.108615,0.),
vec3(0.063326,0.142369,0.),
vec3(0.203528,0.214331,0.),
vec3(-0.667531,0.326090,0.),
vec3(-0.098422,-0.295755,0.),
vec3(-0.885922,0.215369,0.),
vec3(0.566637,0.605213,0.),
vec3(0.039766,-0.396100,0.),
vec3(0.751946,0.453352,0.),
vec3(0.078707,-0.715323,0.),
vec3(-0.075838,-0.529344,0.),
vec3(0.724479,-0.580798,0.),
vec3(0.222999,-0.215125,0.),
vec3(-0.467574,-0.405438,0.),
vec3(-0.248268,-0.814753,0.),
vec3(0.354411,-0.887570,0.),
vec3(0.175817,0.382366,0.),
vec3(0.487472,-0.063082,0.),
vec3(-0.084078,0.898312,0.),
vec3(0.488876,-0.783441,0.),
vec3(0.470016,0.217933,0.),
vec3(-0.696890,-0.549791,0.),
vec3(-0.149693,0.605762,0.),
vec3(0.034211,0.979980,0.),
vec3(0.503098,-0.308878,0.),
vec3(-0.016205,-0.872921,0.),
vec3(0.385784,-0.393902,0.),
vec3(-0.146886,-0.859249,0.),
vec3(0.643361,0.164098,0.),
vec3(0.634388,-0.049471,0.),
vec3(-0.688894,0.007843,0.),
vec3(0.464034,-0.188818,0.),
vec3(-0.440840,0.137486,0.),
vec3(0.364483,0.511704,0.),
vec3(0.034028,0.325968,0.),
vec3(0.099094,-0.308023,0.),
vec3(0.693960,-0.366253,0.),
vec3(0.678884,-0.204688,0.),
vec3(0.001801,0.780328,0.),
vec3(0.145177,-0.898984,0.),
vec3(0.062655,-0.611866,0.),
vec3(0.315226,-0.604297,0.),
vec3(-0.780145,0.486251,0.),
vec3(-0.371868,0.882138,0.),
vec3(0.200476,0.494430,0.),
vec3(-0.494552,-0.711051,0.),
vec3(0.612476,0.705252,0.),
vec3(-0.578845,-0.768792,0.),
vec3(-0.772454,-0.090976,0.),
vec3(0.504440,0.372295,0.),
vec3(0.155736,0.065157,0.),
vec3(0.391522,0.849605,0.),
vec3(-0.620106,-0.328104,0.),
vec3(0.789239,-0.419965,0.),
vec3(-0.545396,0.538133,0.),
vec3(-0.178564,-0.596057,0.)
);
#define inline
// read where it stands: handed over as a parameter the whole table may be copied for every pixel
#if defined(SHADOWLOWQUALITY0) || defined(SHADOWMEDIUMQUALITY0)
#define SCTAPS PoissonSamplers32
#else
#define SCTAPS PoissonSamplers64
#endif
float computeShadowWithCSMPCSS(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArray depthSampler,highp sampler2DArrayShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff,int searchTapCount,int pcfTapCount,vec2 lightSizeUVCorrection,float depthCorrection,float penumbraDarkness)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));
#ifdef USE_REVERSE_DEPTHBUFFER
uvDepth.z=clamp(ZINCLIP,SMALLEST_ABOVE_ZERO,1.);
#else
uvDepth.z=clamp(ZINCLIP,0.,GREATEST_LESS_THAN_ONE);
#endif
vec4 uvDepthLayer=vec4(uvDepth.x,uvDepth.y,layer,uvDepth.z);float blockerDepth=0.0;float sumBlockerDepth=0.0;float numBlocker=0.0;for (int i=0; i<searchTapCount; i ++) {blockerDepth=texture(depthSampler,vec3(uvDepth.xy+(lightSizeUV*lightSizeUVCorrection*shadowMapSizeInverse*PoissonSamplers32[i].xy),layer)).r;if (blockerDepth<depthMetric) {sumBlockerDepth+=blockerDepth;numBlocker++;}}
if (numBlocker<1.0) {return 1.0;} // nothing in the way of the sun: no edge to soften. The maps have a single size, so reading them in a branch is safe
float avgBlockerDepth=sumBlockerDepth/numBlocker;float AAOffset=shadowMapSizeInverse*10.;float penumbraRatio=((depthMetric-avgBlockerDepth)*depthCorrection+AAOffset);vec4 filterRadius=vec4(penumbraRatio*lightSizeUV*lightSizeUVCorrection*shadowMapSizeInverse,0.,0.);float random=getRand(vPositionFromLight.xy);float rotationAngle=random*3.1415926;vec2 rotationVector=vec2(cos(rotationAngle),sin(rotationAngle));float shadow=0.;for (int i=0; i<pcfTapCount; i++) {vec4 offset=vec4(SCTAPS[i],0.);offset=vec4(offset.x*rotationVector.x-offset.y*rotationVector.y,offset.y*rotationVector.x+offset.x*rotationVector.y,0.,0.);shadow+=texture(shadowSampler,uvDepthLayer+offset*filterRadius);}
shadow/=float(pcfTapCount);shadow=mix(shadow,1.,min((depthMetric-avgBlockerDepth)*depthCorrection*penumbraDarkness,1.));shadow=mix(darkness,1.,shadow);
return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}
#define inline
float computeShadowWithPCSS(vec4 vPositionFromLight,float depthMetric,sampler2D depthSampler,highp sampler2DShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff,int searchTapCount,int pcfTapCount,vec3[64] poissonSamplers)
{vec3 clipSpace=vPositionFromLight.xyz/vPositionFromLight.w;vec3 uvDepth=vec3(0.5*clipSpace.xyz+vec3(0.5));uvDepth.z=ZINCLIP;if (depthMetric<0.0 || depthMetric>1.0 || uvDepth.x<0. || uvDepth.x>1.0 || uvDepth.y<0. || uvDepth.y>1.0) {return 1.0;} else {float blockerDepth=0.0;float sumBlockerDepth=0.0;float numBlocker=0.0;for (int i=0; i<searchTapCount; i ++) {blockerDepth=TEXTUREFUNC(depthSampler,uvDepth.xy+(lightSizeUV*shadowMapSizeInverse*PoissonSamplers32[i].xy),0.).r;if (blockerDepth<depthMetric) {sumBlockerDepth+=blockerDepth;numBlocker++;}}
if (numBlocker<1.0) {return 1.0;}
else
{float avgBlockerDepth=sumBlockerDepth/numBlocker;float AAOffset=shadowMapSizeInverse*10.;float penumbraRatio=((depthMetric-avgBlockerDepth)+AAOffset);float filterRadius=penumbraRatio*lightSizeUV*shadowMapSizeInverse;float random=getRand(vPositionFromLight.xy);float rotationAngle=random*3.1415926;vec2 rotationVector=vec2(cos(rotationAngle),sin(rotationAngle));float shadow=0.;for (int i=0; i<pcfTapCount; i++) {vec3 offset=poissonSamplers[i];offset=vec3(offset.x*rotationVector.x-offset.y*rotationVector.y,offset.y*rotationVector.x+offset.x*rotationVector.y,0.);shadow+=TEXTUREFUNC(shadowSampler,uvDepth+offset*filterRadius,0.);}
shadow/=float(pcfTapCount);shadow=mix(shadow,1.,depthMetric-avgBlockerDepth);shadow=mix(darkness,1.,shadow);return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);}}}
#define inline
float computeShadowWithPCSS16(vec4 vPositionFromLight,float depthMetric,sampler2D depthSampler,highp sampler2DShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff)
{return computeShadowWithPCSS(vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,16,16,PoissonSamplers32);}
#define inline
float computeShadowWithPCSS32(vec4 vPositionFromLight,float depthMetric,sampler2D depthSampler,highp sampler2DShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff)
{return computeShadowWithPCSS(vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,16,32,PoissonSamplers32);}
#define inline
float computeShadowWithPCSS64(vec4 vPositionFromLight,float depthMetric,sampler2D depthSampler,highp sampler2DShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff)
{return computeShadowWithPCSS(vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,32,64,PoissonSamplers64);}
#define inline
float computeShadowWithCSMPCSS16(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArray depthSampler,highp sampler2DArrayShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff,vec2 lightSizeUVCorrection,float depthCorrection,float penumbraDarkness)
{return computeShadowWithCSMPCSS(layer,vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,16,16,lightSizeUVCorrection,depthCorrection,penumbraDarkness);}
// 16 looks, not 32: the steps between frames fill in the rest
#define inline
float computeShadowWithCSMPCSS32(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArray depthSampler,highp sampler2DArrayShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff,vec2 lightSizeUVCorrection,float depthCorrection,float penumbraDarkness)
{return computeShadowWithCSMPCSS(layer,vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,16,16,lightSizeUVCorrection,depthCorrection,penumbraDarkness);}
#define inline
float computeShadowWithCSMPCSS64(float layer,vec4 vPositionFromLight,float depthMetric,highp sampler2DArray depthSampler,highp sampler2DArrayShadow shadowSampler,float shadowMapSizeInverse,float lightSizeUV,float darkness,float frustumEdgeFalloff,vec2 lightSizeUVCorrection,float depthCorrection,float penumbraDarkness)
{return computeShadowWithCSMPCSS(layer,vPositionFromLight,depthMetric,depthSampler,shadowSampler,shadowMapSizeInverse,lightSizeUV,darkness,frustumEdgeFalloff,32,64,lightSizeUVCorrection,depthCorrection,penumbraDarkness);}
#endif
#endif

#ifdef DIFFUSE
#if DIFFUSEDIRECTUV==1
#define vDiffuseUV vMainUV1
#elif DIFFUSEDIRECTUV==2
#define vDiffuseUV vMainUV2
#elif DIFFUSEDIRECTUV==3
#define vDiffuseUV vMainUV3
#elif DIFFUSEDIRECTUV==4
#define vDiffuseUV vMainUV4
#elif DIFFUSEDIRECTUV==5
#define vDiffuseUV vMainUV5
#elif DIFFUSEDIRECTUV==6
#define vDiffuseUV vMainUV6
#else
in vec2 vDiffuseUV;
#endif
uniform sampler2D diffuseSampler;
#endif

#ifdef AMBIENT
#if AMBIENTDIRECTUV==1
#define vAmbientUV vMainUV1
#elif AMBIENTDIRECTUV==2
#define vAmbientUV vMainUV2
#elif AMBIENTDIRECTUV==3
#define vAmbientUV vMainUV3
#elif AMBIENTDIRECTUV==4
#define vAmbientUV vMainUV4
#elif AMBIENTDIRECTUV==5
#define vAmbientUV vMainUV5
#elif AMBIENTDIRECTUV==6
#define vAmbientUV vMainUV6
#else
in vec2 vAmbientUV;
#endif
uniform sampler2D ambientSampler;
#endif

#ifdef OPACITY
#if OPACITYDIRECTUV==1
#define vOpacityUV vMainUV1
#elif OPACITYDIRECTUV==2
#define vOpacityUV vMainUV2
#elif OPACITYDIRECTUV==3
#define vOpacityUV vMainUV3
#elif OPACITYDIRECTUV==4
#define vOpacityUV vMainUV4
#elif OPACITYDIRECTUV==5
#define vOpacityUV vMainUV5
#elif OPACITYDIRECTUV==6
#define vOpacityUV vMainUV6
#else
in vec2 vOpacityUV;
#endif
uniform sampler2D opacitySampler;
#endif

#ifdef EMISSIVE
#if EMISSIVEDIRECTUV==1
#define vEmissiveUV vMainUV1
#elif EMISSIVEDIRECTUV==2
#define vEmissiveUV vMainUV2
#elif EMISSIVEDIRECTUV==3
#define vEmissiveUV vMainUV3
#elif EMISSIVEDIRECTUV==4
#define vEmissiveUV vMainUV4
#elif EMISSIVEDIRECTUV==5
#define vEmissiveUV vMainUV5
#elif EMISSIVEDIRECTUV==6
#define vEmissiveUV vMainUV6
#else
in vec2 vEmissiveUV;
#endif
uniform sampler2D emissiveSampler;
#endif

#ifdef LIGHTMAP
#if LIGHTMAPDIRECTUV==1
#define vLightmapUV vMainUV1
#elif LIGHTMAPDIRECTUV==2
#define vLightmapUV vMainUV2
#elif LIGHTMAPDIRECTUV==3
#define vLightmapUV vMainUV3
#elif LIGHTMAPDIRECTUV==4
#define vLightmapUV vMainUV4
#elif LIGHTMAPDIRECTUV==5
#define vLightmapUV vMainUV5
#elif LIGHTMAPDIRECTUV==6
#define vLightmapUV vMainUV6
#else
in vec2 vLightmapUV;
#endif
uniform sampler2D lightmapSampler;
#endif

#ifdef DECAL
#if DECALDIRECTUV==1
#define vDecalUV vMainUV1
#elif DECALDIRECTUV==2
#define vDecalUV vMainUV2
#elif DECALDIRECTUV==3
#define vDecalUV vMainUV3
#elif DECALDIRECTUV==4
#define vDecalUV vMainUV4
#elif DECALDIRECTUV==5
#define vDecalUV vMainUV5
#elif DECALDIRECTUV==6
#define vDecalUV vMainUV6
#else
in vec2 vDecalUV;
#endif
uniform sampler2D decalSampler;
#endif

#ifdef REFRACTION
#ifdef REFRACTIONMAP_3D
uniform samplerCube refractionCubeSampler;
#else
uniform sampler2D refraction2DSampler;
#endif
#endif
#if defined(SPECULARTERM)
#ifdef SPECULAR
#if SPECULARDIRECTUV==1
#define vSpecularUV vMainUV1
#elif SPECULARDIRECTUV==2
#define vSpecularUV vMainUV2
#elif SPECULARDIRECTUV==3
#define vSpecularUV vMainUV3
#elif SPECULARDIRECTUV==4
#define vSpecularUV vMainUV4
#elif SPECULARDIRECTUV==5
#define vSpecularUV vMainUV5
#elif SPECULARDIRECTUV==6
#define vSpecularUV vMainUV6
#else
in vec2 vSpecularUV;
#endif
uniform sampler2D specularSampler;
#endif

#endif
#ifdef FRESNEL
float computeFresnelTerm(vec3 viewDirection,vec3 worldNormal,float bias,float power)
{float fresnelTerm=pow(bias+abs(dot(viewDirection,worldNormal)),power);return clamp(fresnelTerm,0.,1.);}
#endif

#ifdef REFLECTION
#ifdef REFLECTIONMAP_3D
uniform samplerCube reflectionCubeSampler;
#else
uniform sampler2D reflection2DSampler;
#endif
#ifdef REFLECTIONMAP_SKYBOX
in vec3 vPositionUVW;
#else
#if defined(REFLECTIONMAP_EQUIRECTANGULAR_FIXED) || defined(REFLECTIONMAP_MIRROREDEQUIRECTANGULAR_FIXED)
in vec3 vDirectionW;
#endif
#endif
vec3 computeFixedEquirectangularCoords(vec4 worldPos,vec3 worldNormal,vec3 direction)
{float lon=atan(direction.z,direction.x);float lat=acos(direction.y);vec2 sphereCoords=vec2(lon,lat)*RECIPROCAL_PI2*2.0;float s=sphereCoords.x*0.5+0.5;float t=sphereCoords.y;return vec3(s,t,0); }
vec3 computeMirroredFixedEquirectangularCoords(vec4 worldPos,vec3 worldNormal,vec3 direction)
{float lon=atan(direction.z,direction.x);float lat=acos(direction.y);vec2 sphereCoords=vec2(lon,lat)*RECIPROCAL_PI2*2.0;float s=sphereCoords.x*0.5+0.5;float t=sphereCoords.y;return vec3(1.0-s,t,0); }
vec3 computeEquirectangularCoords(vec4 worldPos,vec3 worldNormal,vec3 eyePosition,mat4 reflectionMatrix)
{vec3 cameraToVertex=normalize(worldPos.xyz-eyePosition);vec3 r=normalize(reflect(cameraToVertex,worldNormal));r=vec3(reflectionMatrix*vec4(r,0));float lon=atan(r.z,r.x);float lat=acos(r.y);vec2 sphereCoords=vec2(lon,lat)*RECIPROCAL_PI2*2.0;float s=sphereCoords.x*0.5+0.5;float t=sphereCoords.y;return vec3(s,t,0);}
vec3 computeSphericalCoords(vec4 worldPos,vec3 worldNormal,mat4 view,mat4 reflectionMatrix)
{vec3 viewDir=normalize(vec3(view*worldPos));vec3 viewNormal=normalize(vec3(view*vec4(worldNormal,0.0)));vec3 r=reflect(viewDir,viewNormal);r=vec3(reflectionMatrix*vec4(r,0));r.z=r.z-1.0;float m=2.0*length(r);return vec3(r.x/m+0.5,1.0-r.y/m-0.5,0);}
vec3 computePlanarCoords(vec4 worldPos,vec3 worldNormal,vec3 eyePosition,mat4 reflectionMatrix)
{vec3 viewDir=worldPos.xyz-eyePosition;vec3 coords=normalize(reflect(viewDir,worldNormal));return vec3(reflectionMatrix*vec4(coords,1));}
vec3 computeCubicCoords(vec4 worldPos,vec3 worldNormal,vec3 eyePosition,mat4 reflectionMatrix)
{vec3 viewDir=normalize(worldPos.xyz-eyePosition);vec3 coords=reflect(viewDir,worldNormal);coords=vec3(reflectionMatrix*vec4(coords,0));
#ifdef INVERTCUBICMAP
coords.y*=-1.0;
#endif
return coords;}
vec3 computeCubicLocalCoords(vec4 worldPos,vec3 worldNormal,vec3 eyePosition,mat4 reflectionMatrix,vec3 reflectionSize,vec3 reflectionPosition)
{vec3 viewDir=normalize(worldPos.xyz-eyePosition);vec3 coords=reflect(viewDir,worldNormal);coords=parallaxCorrectNormal(worldPos.xyz,coords,reflectionSize,reflectionPosition);coords=vec3(reflectionMatrix*vec4(coords,0));
#ifdef INVERTCUBICMAP
coords.y*=-1.0;
#endif
return coords;}
vec3 computeProjectionCoords(vec4 worldPos,mat4 view,mat4 reflectionMatrix)
{return vec3(reflectionMatrix*(view*worldPos));}
vec3 computeSkyBoxCoords(vec3 positionW,mat4 reflectionMatrix)
{return vec3(reflectionMatrix*vec4(positionW,1.));}
#ifdef REFLECTION
vec3 computeReflectionCoords(vec4 worldPos,vec3 worldNormal)
{
#ifdef REFLECTIONMAP_MIRROREDEQUIRECTANGULAR_FIXED
vec3 direction=normalize(vDirectionW);return computeMirroredFixedEquirectangularCoords(worldPos,worldNormal,direction);
#endif
#ifdef REFLECTIONMAP_EQUIRECTANGULAR_FIXED
vec3 direction=normalize(vDirectionW);return computeFixedEquirectangularCoords(worldPos,worldNormal,direction);
#endif
#ifdef REFLECTIONMAP_EQUIRECTANGULAR
return computeEquirectangularCoords(worldPos,worldNormal,vEyePosition.xyz,reflectionMatrix);
#endif
#ifdef REFLECTIONMAP_SPHERICAL
return computeSphericalCoords(worldPos,worldNormal,view,reflectionMatrix);
#endif
#ifdef REFLECTIONMAP_PLANAR
return computePlanarCoords(worldPos,worldNormal,vEyePosition.xyz,reflectionMatrix);
#endif
#ifdef REFLECTIONMAP_CUBIC
#ifdef USE_LOCAL_REFLECTIONMAP_CUBIC
return computeCubicLocalCoords(worldPos,worldNormal,vEyePosition.xyz,reflectionMatrix,vReflectionSize,vReflectionPosition);
#else
return computeCubicCoords(worldPos,worldNormal,vEyePosition.xyz,reflectionMatrix);
#endif
#endif
#ifdef REFLECTIONMAP_PROJECTION
return computeProjectionCoords(worldPos,view,reflectionMatrix);
#endif
#ifdef REFLECTIONMAP_SKYBOX
return computeSkyBoxCoords(vPositionUVW,reflectionMatrix);
#endif
#ifdef REFLECTIONMAP_EXPLICIT
return vec3(0,0,0);
#endif
}
#endif

#endif
#ifdef EXPOSURE
uniform float exposureLinear;
#endif
#ifdef CONTRAST
uniform float contrast;
#endif
#ifdef WHITEBALANCE
uniform mat3 whiteBalanceMatrix;
#endif
#if defined(VIGNETTE) || defined(DITHER)
uniform vec2 vInverseScreenSize;
#endif
#ifdef VIGNETTE
uniform vec4 vignetteSettings1;uniform vec4 vignetteSettings2;
#endif
#ifdef COLORCURVES
uniform vec4 vCameraColorCurveNegative;uniform vec4 vCameraColorCurveNeutral;uniform vec4 vCameraColorCurvePositive;
#endif
#ifdef COLORGRADING
#ifdef COLORGRADING3D
uniform highp sampler3D txColorTransform;
#else
uniform sampler2D txColorTransform;
#endif
uniform vec4 colorTransformSettings;
#endif
#ifdef DITHER
uniform float ditherIntensity;
#endif

#if defined(COLORGRADING) && !defined(COLORGRADING3D)
/** 
* Polyfill for SAMPLE_TEXTURE_3D,which is unsupported in WebGL.
* sampler3dSetting.x=textureOffset (0.5/textureSize).
* sampler3dSetting.y=textureSize.
*/
#define inline
vec3 sampleTexture3D(sampler2D colorTransform,vec3 color,vec2 sampler3dSetting)
{float sliceSize=2.0*sampler3dSetting.x; 
#ifdef SAMPLER3DGREENDEPTH
float sliceContinuous=(color.g-sampler3dSetting.x)*sampler3dSetting.y;
#else
float sliceContinuous=(color.b-sampler3dSetting.x)*sampler3dSetting.y;
#endif
float sliceInteger=floor(sliceContinuous);float sliceFraction=sliceContinuous-sliceInteger;
#ifdef SAMPLER3DGREENDEPTH
vec2 sliceUV=color.rb;
#else
vec2 sliceUV=color.rg;
#endif
sliceUV.x*=sliceSize;sliceUV.x+=sliceInteger*sliceSize;sliceUV=saturate(sliceUV);vec4 slice0Color=texture(colorTransform,sliceUV);sliceUV.x+=sliceSize;sliceUV=saturate(sliceUV);vec4 slice1Color=texture(colorTransform,sliceUV);vec3 result=mix(slice0Color.rgb,slice1Color.rgb,sliceFraction);
#ifdef SAMPLER3DBGRMAP
color.rgb=result.rgb;
#else
color.rgb=result.bgr;
#endif
return color;}
#endif
#if TONEMAPPING==3
const float PBRNeutralStartCompression=0.8-0.04;const float PBRNeutralDesaturation=0.15;vec3 PBRNeutralToneMapping( vec3 color ) {float x=min(color.r,min(color.g,color.b));float offset=x<0.08 ? x-6.25*x*x : 0.04;float peak=max(color.r,max(color.g,color.b));if (peak<PBRNeutralStartCompression) return color;float d=1.-PBRNeutralStartCompression;float newPeak=1.-d*d/(peak+d-PBRNeutralStartCompression);color*=newPeak/peak;float g=1.-1./(PBRNeutralDesaturation*(peak-newPeak)+1.);return mix(color,newPeak*vec3(1,1,1),g);}
#endif
#if TONEMAPPING==2
const mat3 ACESInputMat=mat3(
vec3(0.59719,0.07600,0.02840),
vec3(0.35458,0.90834,0.13383),
vec3(0.04823,0.01566,0.83777)
);const mat3 ACESOutputMat=mat3(
vec3( 1.60475,-0.10208,-0.00327),
vec3(-0.53108, 1.10813,-0.07276),
vec3(-0.07367,-0.00605, 1.07602)
);vec3 RRTAndODTFit(vec3 v)
{vec3 a=v*(v+0.0245786)-0.000090537;vec3 b=v*(0.983729*v+0.4329510)+0.238081;return a/b;}
vec3 ACESFitted(vec3 color)
{color=ACESInputMat*color;color=RRTAndODTFit(color);color=ACESOutputMat*color;color=saturate(color);return color;}
#endif
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_DEFINITIONS
vec4 applyImageProcessing(vec4 result) {
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_UPDATERESULT_ATSTART
#ifdef WHITEBALANCE
result.rgb=whiteBalanceMatrix*result.rgb;result.rgb=max(result.rgb,0.0);
#endif
#ifdef EXPOSURE
result.rgb*=exposureLinear;
#endif
#ifdef VIGNETTE
vec2 viewportXY=gl_FragCoord.xy*vInverseScreenSize;viewportXY=viewportXY*2.0-1.0;vec3 vignetteXY1=vec3(viewportXY*vignetteSettings1.xy+vignetteSettings1.zw,1.0);float vignetteTerm=dot(vignetteXY1,vignetteXY1);float vignette=pow(vignetteTerm,vignetteSettings2.w);vec3 vignetteColor=vignetteSettings2.rgb;
#ifdef VIGNETTEBLENDMODEMULTIPLY
vec3 vignetteColorMultiplier=mix(vignetteColor,vec3(1,1,1),vignette);result.rgb*=vignetteColorMultiplier;
#endif
#ifdef VIGNETTEBLENDMODEOPAQUE
result.rgb=mix(vignetteColor,result.rgb,vignette);
#endif
#endif
#if TONEMAPPING==3
result.rgb=PBRNeutralToneMapping(result.rgb);
#elif TONEMAPPING==2
result.rgb=ACESFitted(result.rgb);
#elif TONEMAPPING==1
const float tonemappingCalibration=1.590579;result.rgb=1.0-exp2(-tonemappingCalibration*result.rgb);
#endif
result.rgb=toGammaSpace(result.rgb);result.rgb=saturate(result.rgb);
#ifdef CONTRAST
vec3 resultHighContrast=result.rgb*result.rgb*(3.0-2.0*result.rgb);if (contrast<1.0) {result.rgb=mix(vec3(0.5,0.5,0.5),result.rgb,contrast);} else {result.rgb=mix(result.rgb,resultHighContrast,contrast-1.0);}
result.rgb=max(result.rgb,0.);
#endif
#ifdef COLORGRADING
vec3 colorTransformInput=result.rgb*colorTransformSettings.xxx+colorTransformSettings.yyy;
#ifdef COLORGRADING3D
vec3 colorTransformOutput=texture(txColorTransform,colorTransformInput).rgb;
#else
vec3 colorTransformOutput=sampleTexture3D(txColorTransform,colorTransformInput,colorTransformSettings.yz).rgb;
#endif
result.rgb=mix(result.rgb,colorTransformOutput,colorTransformSettings.www);
#endif
#ifdef COLORCURVES
float luma=getLuminance(result.rgb);vec2 curveMix=clamp(vec2(luma*3.0-1.5,luma*-3.0+1.5),vec2(0.0),vec2(1.0));vec4 colorCurve=vCameraColorCurveNeutral+curveMix.x*vCameraColorCurvePositive-curveMix.y*vCameraColorCurveNegative;result.rgb*=colorCurve.rgb;result.rgb=mix(vec3(luma),result.rgb,colorCurve.a);
#endif
#ifdef DITHER
float rand=getRand(gl_FragCoord.xy*vInverseScreenSize);float dither=mix(-ditherIntensity,ditherIntensity,rand);result.rgb=saturate(result.rgb+vec3(dither));
#endif
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_UPDATERESULT_ATEND
return result;}
#if TEXTURE_REPETITION_MODE>0
vec4 _texRepHash4(vec2 p) {return fract(sin(vec4(
1.0+dot(p,vec2(37.0,17.0)),
2.0+dot(p,vec2(11.0,47.0)),
3.0+dot(p,vec2(41.0,29.0)),
4.0+dot(p,vec2(23.0,31.0))
))*103.0);}
#endif
#if TEXTURE_REPETITION_MODE==1
vec4 _texRepSample(sampler2D samp,vec2 uv) {float k=texture(samp,0.005*uv).x;float index=k*8.0;float f=fract(index);float i=floor(index+0.5);float ib=floor(index);f=min(f,1.0-f)*2.0;vec2 offa=sin(vec2(3.0,7.0)*i);vec2 offb=sin(vec2(3.0,7.0)*ib);vec2 dx=dFdx(uv);vec2 dy=dFdy(uv);vec4 cola=textureGrad(samp,uv+0.3*offa,dx,dy);vec4 colb=textureGrad(samp,uv+0.3*offb,dx,dy);float colSum=cola.x+cola.y+cola.z-colb.x-colb.y-colb.z;return mix(cola,colb,smoothstep(0.2,0.8,f-0.1*colSum));}
#elif TEXTURE_REPETITION_MODE==2
#ifndef TEXTURE_REPETITION_M_PI
#define TEXTURE_REPETITION_M_PI 3.14159265358979
#endif
vec2 _texRepHexHash(vec2 p) {vec2 r=mat2(127.1,269.5,311.7,183.3)*p;return fract(sin(r)*43758.5453);}
void _texRepTriangleGrid(
out float w1,out float w2,out float w3,
out ivec2 vertex1,out ivec2 vertex2,out ivec2 vertex3,
vec2 st
) {st*=2.0*sqrt(3.0);mat2 gridToSkewedGrid=mat2(1.0,0.0,-0.57735027,1.15470054);vec2 skewedCoord=gridToSkewedGrid*st;ivec2 baseId=ivec2(floor(skewedCoord));vec3 temp=vec3(fract(skewedCoord),0.0);temp.z=1.0-temp.x-temp.y;float s=step(0.0,-temp.z);float s2=2.0*s-1.0;w1=-temp.z*s2;w2=s-temp.y*s2;w3=s-temp.x*s2;vertex1=baseId+ivec2(int(s),int(s));vertex2=baseId+ivec2(int(s),int(1.0-s));vertex3=baseId+ivec2(int(1.0-s),int(s));}
vec2 _texRepMakeCenST(ivec2 Vertex) {mat2 invSkewMat=mat2(1.0,0.0,0.5,1.0/1.15470054);return (invSkewMat*vec2(Vertex))/(2.0*sqrt(3.0));}
mat2 _texRepLoadRot2x2(ivec2 idx,float rotStr) {float angle=float(abs(idx.x*idx.y)+abs(idx.x+idx.y))+TEXTURE_REPETITION_M_PI;angle=mod(angle,2.0*TEXTURE_REPETITION_M_PI);if (angle<0.0) angle+=2.0*TEXTURE_REPETITION_M_PI;if (angle>TEXTURE_REPETITION_M_PI) angle-=TEXTURE_REPETITION_M_PI;angle*=rotStr;float cs=cos(angle);float si=sin(angle);return mat2(cs,si,-si,cs);}
vec3 _texRepGain3(vec3 x,float r) {float k=log(1.0-r)/log(0.5);vec3 s=2.0*step(0.5,x);vec3 m=2.0*(1.0-s);vec3 res=0.5*s+0.25*m*pow(max(vec3(0.0),s+x*m),vec3(k));return res/(res.x+res.y+res.z);}
vec4 _texRepSample(sampler2D samp,vec2 uv) {float rotStrength=vTextureRepetitionHexTilingParams.x;float fallOffContrast=vTextureRepetitionHexTilingParams.y;float expVal=vTextureRepetitionHexTilingParams.z;float r=vTextureRepetitionHexTilingParams.w;vec2 dSTdx=dFdx(uv);vec2 dSTdy=dFdy(uv);float w1,w2,w3;ivec2 vertex1,vertex2,vertex3;_texRepTriangleGrid(w1,w2,w3,vertex1,vertex2,vertex3,uv);mat2 rot1=_texRepLoadRot2x2(vertex1,rotStrength);mat2 rot2=_texRepLoadRot2x2(vertex2,rotStrength);mat2 rot3=_texRepLoadRot2x2(vertex3,rotStrength);vec2 cen1=_texRepMakeCenST(vertex1);vec2 cen2=_texRepMakeCenST(vertex2);vec2 cen3=_texRepMakeCenST(vertex3);vec2 st1=(uv-cen1)*rot1+cen1+_texRepHexHash(vec2(vertex1));vec2 st2=(uv-cen2)*rot2+cen2+_texRepHexHash(vec2(vertex2));vec2 st3=(uv-cen3)*rot3+cen3+_texRepHexHash(vec2(vertex3));vec4 c1=textureGrad(samp,st1,dSTdx*rot1,dSTdy*rot1);vec4 c2=textureGrad(samp,st2,dSTdx*rot2,dSTdy*rot2);vec4 c3=textureGrad(samp,st3,dSTdx*rot3,dSTdy*rot3);vec3 Lw=vec3(0.299,0.587,0.114);vec3 Dw=vec3(dot(c1.rgb,Lw),dot(c2.rgb,Lw),dot(c3.rgb,Lw));Dw=mix(vec3(1.0),Dw,fallOffContrast);vec3 W=Dw*pow(vec3(w1,w2,w3),vec3(expVal));W/=(W.x+W.y+W.z);if (r != 0.5) {W=_texRepGain3(W,r);}
return W.x*c1+W.y*c2+W.z*c3;}
#elif TEXTURE_REPETITION_MODE==3
vec4 _texRepSample(sampler2D samp,vec2 uv) {vec2 iuv=floor(uv);vec2 fuv=fract(uv);vec4 ofa=_texRepHash4(iuv+vec2(0.0,0.0));vec4 ofb=_texRepHash4(iuv+vec2(1.0,0.0));vec4 ofc=_texRepHash4(iuv+vec2(0.0,1.0));vec4 ofd=_texRepHash4(iuv+vec2(1.0,1.0));vec2 dx=dFdx(uv);vec2 dy=dFdy(uv);ofa.zw=sign(ofa.zw-0.5);ofb.zw=sign(ofb.zw-0.5);ofc.zw=sign(ofc.zw-0.5);ofd.zw=sign(ofd.zw-0.5);vec2 uva=uv*ofa.zw+ofa.xy; vec2 ddxa=dx*ofa.zw; vec2 ddya=dy*ofa.zw;vec2 uvb=uv*ofb.zw+ofb.xy; vec2 ddxb=dx*ofb.zw; vec2 ddyb=dy*ofb.zw;vec2 uvc=uv*ofc.zw+ofc.xy; vec2 ddxc=dx*ofc.zw; vec2 ddyc=dy*ofc.zw;vec2 uvd=uv*ofd.zw+ofd.xy; vec2 ddxd=dx*ofd.zw; vec2 ddyd=dy*ofd.zw;vec2 b=smoothstep(0.25,0.75,fuv);return mix(
mix(textureGrad(samp,uva,ddxa,ddya),textureGrad(samp,uvb,ddxb,ddyb),b.x),
mix(textureGrad(samp,uvc,ddxc,ddyc),textureGrad(samp,uvd,ddxd,ddyd),b.x),
b.y
);}
#elif TEXTURE_REPETITION_MODE==4
vec4 _texRepSample(sampler2D samp,vec2 uv) {vec2 p=floor(uv);vec2 f=fract(uv);vec2 dx=dFdx(uv);vec2 dy=dFdy(uv);vec4 va=vec4(0.0);float wt=0.0;float w2=0.0;for (int j=-1; j<=1; j++) {for (int i=-1; i<=1; i++) {vec2 g=vec2(float(i),float(j));vec4 o=_texRepHash4(p+g);vec2 r=g-f+o.xy;float d=dot(r,r);float w=exp(-5.0*d);vec4 c=textureGrad(samp,uv+o.zw,dx,dy);va+=w*c;wt+=w;w2+=w*w;}}
float mean=0.3;vec4 res=mean+(va-wt*mean)/sqrt(w2);return mix(va/wt,res,0.4);}
#endif
#if TEXTURE_REPETITION_MODE>0
#define TEXRD(s,uv) _texRepSample(s,uv)
#else
#define TEXRD(s,uv) texture(s,uv)
#endif
#define TEXRD_DEFINED

#ifndef TEXRD_DEFINED
#define TEXRD(s,uv) texture(s,uv)
#define TEXRD_DEFINED
#endif
#if defined(BUMP) || defined(BENTNORMAL) || defined(CLEARCOAT_BUMP) || defined(ANISOTROPIC) || defined(DETAIL)
#if defined(TANGENT) && defined(NORMAL)
in mat3 vTBN;
#endif
#ifdef OBJECTSPACE_NORMALMAP
uniform mat4 normalMatrix;
#if defined(WEBGL2) || defined(WEBGPU)
mat4 toNormalMatrix(mat4 wMatrix)
{mat4 ret=inverse(wMatrix);ret=transpose(ret);ret[0][3]=0.;ret[1][3]=0.;ret[2][3]=0.;ret[3]=vec4(0.,0.,0.,1.);return ret;}
#else
mat4 toNormalMatrix(mat4 m)
{float
a00=m[0][0],a01=m[0][1],a02=m[0][2],a03=m[0][3],
a10=m[1][0],a11=m[1][1],a12=m[1][2],a13=m[1][3],
a20=m[2][0],a21=m[2][1],a22=m[2][2],a23=m[2][3],
a30=m[3][0],a31=m[3][1],a32=m[3][2],a33=m[3][3],
b00=a00*a11-a01*a10,
b01=a00*a12-a02*a10,
b02=a00*a13-a03*a10,
b03=a01*a12-a02*a11,
b04=a01*a13-a03*a11,
b05=a02*a13-a03*a12,
b06=a20*a31-a21*a30,
b07=a20*a32-a22*a30,
b08=a20*a33-a23*a30,
b09=a21*a32-a22*a31,
b10=a21*a33-a23*a31,
b11=a22*a33-a23*a32,
det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;mat4 mi=mat4(
a11*b11-a12*b10+a13*b09,
a02*b10-a01*b11-a03*b09,
a31*b05-a32*b04+a33*b03,
a22*b04-a21*b05-a23*b03,
a12*b08-a10*b11-a13*b07,
a00*b11-a02*b08+a03*b07,
a32*b02-a30*b05-a33*b01,
a20*b05-a22*b02+a23*b01,
a10*b10-a11*b08+a13*b06,
a01*b08-a00*b10-a03*b06,
a30*b04-a31*b02+a33*b00,
a21*b02-a20*b04-a23*b00,
a11*b07-a10*b09-a12*b06,
a00*b09-a01*b07+a02*b06,
a31*b01-a30*b03-a32*b00,
a20*b03-a21*b01+a22*b00)/det;return mat4(mi[0][0],mi[1][0],mi[2][0],mi[3][0],
mi[0][1],mi[1][1],mi[2][1],mi[3][1],
mi[0][2],mi[1][2],mi[2][2],mi[3][2],
mi[0][3],mi[1][3],mi[2][3],mi[3][3]);}
#endif
#endif
vec3 perturbNormalBase(mat3 cotangentFrame,vec3 normal,float scale)
{
#ifdef NORMALXYSCALE
normal=normalize(normal*vec3(scale,scale,1.0));
#endif
return normalize(cotangentFrame*normal);}
vec3 perturbNormal(mat3 cotangentFrame,vec3 textureSample,float scale)
{return perturbNormalBase(cotangentFrame,textureSample*2.0-1.0,scale);}
mat3 cotangent_frame(vec3 normal,vec3 p,vec2 uv,vec2 tangentSpaceParams)
{vec3 dp1=dFdx(p);vec3 dp2=dFdy(p);vec2 duv1=dFdx(uv);vec2 duv2=dFdy(uv);vec3 dp2perp=cross(dp2,normal);vec3 dp1perp=cross(normal,dp1);vec3 tangent=dp2perp*duv1.x+dp1perp*duv2.x;vec3 bitangent=dp2perp*duv1.y+dp1perp*duv2.y;tangent*=tangentSpaceParams.x;bitangent*=tangentSpaceParams.y;float det=max(dot(tangent,tangent),dot(bitangent,bitangent));float invmax=det==0.0 ? 0.0 : inversesqrt(det);return mat3(tangent*invmax,bitangent*invmax,normal);}
#endif

#if defined(BUMP)
#ifdef BUMP
#if BUMPDIRECTUV==1
#define vBumpUV vMainUV1
#elif BUMPDIRECTUV==2
#define vBumpUV vMainUV2
#elif BUMPDIRECTUV==3
#define vBumpUV vMainUV3
#elif BUMPDIRECTUV==4
#define vBumpUV vMainUV4
#elif BUMPDIRECTUV==5
#define vBumpUV vMainUV5
#elif BUMPDIRECTUV==6
#define vBumpUV vMainUV6
#else
in vec2 vBumpUV;
#endif
uniform sampler2D bumpSampler;
#endif

#endif
#if defined(DETAIL)
#ifdef DETAIL
#if DETAILDIRECTUV==1
#define vDetailUV vMainUV1
#elif DETAILDIRECTUV==2
#define vDetailUV vMainUV2
#elif DETAILDIRECTUV==3
#define vDetailUV vMainUV3
#elif DETAILDIRECTUV==4
#define vDetailUV vMainUV4
#elif DETAILDIRECTUV==5
#define vDetailUV vMainUV5
#elif DETAILDIRECTUV==6
#define vDetailUV vMainUV6
#else
in vec2 vDetailUV;
#endif
uniform sampler2D detailSampler;
#endif

#endif
#if defined(BUMP) && defined(PARALLAX)
const float minSamples=4.;const float maxSamples=15.;const int iMaxSamples=15;vec2 parallaxOcclusion(vec3 vViewDirCoT,vec3 vNormalCoT,vec2 texCoord,float parallaxScale) {float parallaxLimit=length(vViewDirCoT.xy)/vViewDirCoT.z;parallaxLimit*=parallaxScale;vec2 vOffsetDir=normalize(vViewDirCoT.xy);vec2 vMaxOffset=vOffsetDir*parallaxLimit;float numSamples=maxSamples+(dot(vViewDirCoT,vNormalCoT)*(minSamples-maxSamples));float stepSize=1.0/numSamples;float currRayHeight=1.0;vec2 vCurrOffset=vec2(0,0);vec2 vLastOffset=vec2(0,0);float lastSampledHeight=1.0;float currSampledHeight=1.0;bool keepWorking=true;for (int i=0; i<iMaxSamples; i++)
{currSampledHeight=texture(bumpSampler,texCoord+vCurrOffset).w;if (!keepWorking)
{}
else if (currSampledHeight>currRayHeight)
{float delta1=currSampledHeight-currRayHeight;float delta2=(currRayHeight+stepSize)-lastSampledHeight;float ratio=delta1/(delta1+delta2);vCurrOffset=(ratio)* vLastOffset+(1.0-ratio)*vCurrOffset;keepWorking=false;}
else
{currRayHeight-=stepSize;vLastOffset=vCurrOffset;
#ifdef PARALLAX_RHS
vCurrOffset-=stepSize*vMaxOffset;
#else
vCurrOffset+=stepSize*vMaxOffset;
#endif
lastSampledHeight=currSampledHeight;}}
return vCurrOffset;}
vec2 parallaxOffset(vec3 viewDir,float heightScale)
{float height=texture(bumpSampler,vBumpUV).w;vec2 texCoordOffset=heightScale*viewDir.xy*height;
#ifdef PARALLAX_RHS
return texCoordOffset;
#else
return -texCoordOffset;
#endif
}
#endif

#ifdef CLIPPLANE
in float fClipDistance;
#endif
#ifdef CLIPPLANE2
in float fClipDistance2;
#endif
#ifdef CLIPPLANE3
in float fClipDistance3;
#endif
#ifdef CLIPPLANE4
in float fClipDistance4;
#endif
#ifdef CLIPPLANE5
in float fClipDistance5;
#endif
#ifdef CLIPPLANE6
in float fClipDistance6;
#endif

#ifdef LOGARITHMICDEPTH
uniform float logarithmicDepthConstant;in float vFragmentDepth;
#endif

#ifdef FOG
#define FOGMODE_NONE 0.
#define FOGMODE_EXP 1.
#define FOGMODE_EXP2 2.
#define FOGMODE_LINEAR 3.
#define E 2.71828
uniform vec4 vFogInfos;uniform vec3 vFogColor;in vec3 vFogDistance;float CalcFogFactor()
{float fogCoeff=1.0;float fogStart=vFogInfos.y;float fogEnd=vFogInfos.z;float fogDensity=vFogInfos.w;float fogDistance=length(vFogDistance);if (FOGMODE_LINEAR==vFogInfos.x)
{fogCoeff=(fogEnd-fogDistance)/(fogEnd-fogStart);}
else if (FOGMODE_EXP==vFogInfos.x)
{fogCoeff=1.0/pow(E,fogDistance*fogDensity);}
else if (FOGMODE_EXP2==vFogInfos.x)
{fogCoeff=1.0/pow(E,fogDistance*fogDistance*fogDensity*fogDensity);}
return clamp(fogCoeff,0.0,1.0);}
#endif

#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#if defined(CLIPPLANE) || defined(CLIPPLANE2) || defined(CLIPPLANE3) || defined(CLIPPLANE4) || defined(CLIPPLANE5) || defined(CLIPPLANE6)
if (false) {}
#endif
#ifdef CLIPPLANE
else if (fClipDistance>0.0)
{discard;}
#endif
#ifdef CLIPPLANE2
else if (fClipDistance2>0.0)
{discard;}
#endif
#ifdef CLIPPLANE3
else if (fClipDistance3>0.0)
{discard;}
#endif
#ifdef CLIPPLANE4
else if (fClipDistance4>0.0)
{discard;}
#endif
#ifdef CLIPPLANE5
else if (fClipDistance5>0.0)
{discard;}
#endif
#ifdef CLIPPLANE6
else if (fClipDistance6>0.0)
{discard;}
#endif

vec3 viewDirectionW=normalize(vEyePosition.xyz-vPositionW);vec4 baseColor=vec4(1.,1.,1.,1.);vec3 diffuseColor=vDiffuseColor.rgb;float alpha=vDiffuseColor.a;
#ifdef NORMAL
vec3 normalW=normalize(vNormalW);
#else
vec3 normalW=normalize(cross(dFdx(vPositionW),dFdy(vPositionW)))*vEyePosition.w;
#endif
vec2 uvOffset=vec2(0.0,0.0);
#if defined(BUMP) || defined(PARALLAX) || defined(DETAIL)
#ifdef NORMALXYSCALE
float normalScale=1.0;
#elif defined(BUMP)
float normalScale=vBumpInfos.y;
#else
float normalScale=1.0;
#endif
#if defined(TANGENT) && defined(NORMAL)
mat3 TBN=vTBN;
#elif defined(BUMP)
vec2 TBNUV=gl_FrontFacing ? vBumpUV : -vBumpUV;mat3 TBN=cotangent_frame(normalW*normalScale,vPositionW,TBNUV,vTangentSpaceParams);
#else
vec2 TBNUV=gl_FrontFacing ? vDetailUV : -vDetailUV;mat3 TBN=cotangent_frame(normalW*normalScale,vPositionW,TBNUV,vec2(1.,1.));
#endif
#elif defined(ANISOTROPIC)
#if defined(TANGENT) && defined(NORMAL)
mat3 TBN=vTBN;
#else
vec2 TBNUV=gl_FrontFacing ? vMainUV1 : -vMainUV1;mat3 TBN=cotangent_frame(normalW,vPositionW,TBNUV,vec2(1.,1.));
#endif
#endif
#ifdef PARALLAX
mat3 invTBN=transposeMat3(TBN);
#ifdef PARALLAXOCCLUSION
uvOffset=parallaxOcclusion(invTBN*-viewDirectionW,invTBN*normalW,vBumpUV,vBumpInfos.z);
#else
uvOffset=parallaxOffset(invTBN*viewDirectionW,vBumpInfos.z);
#endif
#endif
#ifdef DETAIL
vec4 detailColor=texture(detailSampler,vDetailUV+uvOffset);vec2 detailNormalRG=detailColor.wy*2.0-1.0;float detailNormalB=sqrt(1.-saturate(dot(detailNormalRG,detailNormalRG)));vec3 detailNormal=vec3(detailNormalRG,detailNormalB);
#endif
#ifdef BUMP
#ifdef OBJECTSPACE_NORMALMAP
#define CUSTOM_FRAGMENT_BUMP_FRAGMENT
normalW=normalize(TEXRD(bumpSampler,vBumpUV).xyz *2.0-1.0);normalW=normalize(mat3(normalMatrix)*normalW);
#elif !defined(DETAIL)
normalW=perturbNormal(TBN,TEXRD(bumpSampler,vBumpUV+uvOffset).xyz,vBumpInfos.y);
#else
vec3 bumpNormal=TEXRD(bumpSampler,vBumpUV+uvOffset).xyz*2.0-1.0;
#if DETAIL_NORMALBLENDMETHOD==0 
detailNormal.xy*=vDetailInfos.z;vec3 blendedNormal=normalize(vec3(bumpNormal.xy+detailNormal.xy,bumpNormal.z*detailNormal.z));
#elif DETAIL_NORMALBLENDMETHOD==1 
detailNormal.xy*=vDetailInfos.z;bumpNormal+=vec3(0.0,0.0,1.0);detailNormal*=vec3(-1.0,-1.0,1.0);vec3 blendedNormal=bumpNormal*dot(bumpNormal,detailNormal)/bumpNormal.z-detailNormal;
#endif
normalW=perturbNormalBase(TBN,blendedNormal,vBumpInfos.y);
#endif
#elif defined(DETAIL)
detailNormal.xy*=vDetailInfos.z;normalW=perturbNormalBase(TBN,detailNormal,vDetailInfos.z);
#endif

#ifdef TWOSIDEDLIGHTING
normalW=gl_FrontFacing ? normalW : -normalW;
#endif
#ifdef DIFFUSE
baseColor=TEXRD(diffuseSampler,vDiffuseUV+uvOffset);
#if defined(ALPHATEST) && !defined(ALPHATEST_AFTERALLALPHACOMPUTATIONS)
if (baseColor.a<alphaCutOff)
discard;
#endif
#ifdef ALPHAFROMDIFFUSE
alpha*=baseColor.a;
#endif
#define CUSTOM_FRAGMENT_UPDATE_ALPHA
baseColor.rgb*=vDiffuseInfos.y;
#endif
#if defined(DECAL) && !defined(DECAL_AFTER_DETAIL)
vec4 decalColor=texture(decalSampler,vDecalUV+uvOffset);
#ifdef DECAL
#ifdef _GAMMADECAL_NOTUSED_
decalColor.rgb=toLinearSpace(decalColor.rgb);
#endif
#ifdef DECAL_SMOOTHALPHA
decalColor.a*=decalColor.a;
#endif
baseColor.rgb=mix(baseColor.rgb,decalColor.rgb,decalColor.a);
#endif

#endif
#ifdef DEPTHPREPASS
#ifdef OPACITY
vec4 opacityMap=TEXRD(opacitySampler,vOpacityUV+uvOffset);
#ifdef OPACITYRGB
opacityMap.rgb=opacityMap.rgb*vec3(0.3,0.59,0.11);alpha*=(opacityMap.x+opacityMap.y+opacityMap.z)* vOpacityInfos.y;
#else
alpha*=opacityMap.a*vOpacityInfos.y;
#endif
#endif
#if defined(VERTEXALPHA) || defined(INSTANCESCOLOR) && defined(INSTANCES)
alpha*=vColor.a;
#endif
#ifdef OPACITYFRESNEL
float opacityFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,opacityParts.z,opacityParts.w);alpha+=opacityParts.x*(1.0-opacityFresnelTerm)+opacityFresnelTerm*opacityParts.y;
#endif
#ifdef ALPHATEST
#ifdef ALPHATEST_AFTERALLALPHACOMPUTATIONS
if (alpha<alphaCutOff)
discard;
#endif
#ifndef ALPHABLEND
alpha=1.0;
#endif
#endif

#endif
#ifdef DEPTHPREPASS
glFragColor=vec4(0.,0.,0.,1.0);return;
#endif

#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
baseColor.rgb*=vColor.rgb;
#endif
#ifdef DETAIL
baseColor.rgb=baseColor.rgb*2.0*mix(0.5,detailColor.r,vDetailInfos.y);
#endif
#if defined(DECAL) && defined(DECAL_AFTER_DETAIL)
vec4 decalColor=texture(decalSampler,vDecalUV+uvOffset);
#ifdef DECAL
#ifdef _GAMMADECAL_NOTUSED_
decalColor.rgb=toLinearSpace(decalColor.rgb);
#endif
#ifdef DECAL_SMOOTHALPHA
decalColor.a*=decalColor.a;
#endif
baseColor.rgb=mix(baseColor.rgb,decalColor.rgb,decalColor.a);
#endif

#endif
#define CUSTOM_FRAGMENT_UPDATE_DIFFUSE
vec3 baseAmbientColor=vec3(1.,1.,1.);
#ifdef AMBIENT
baseAmbientColor=TEXRD(ambientSampler,vAmbientUV+uvOffset).rgb*vAmbientInfos.y;
#endif
#define CUSTOM_FRAGMENT_BEFORE_LIGHTS
float glossiness=vSpecularColor.a;vec3 specularColor=vSpecularColor.rgb;
#ifdef SPECULARTERM
#ifdef SPECULAR
vec4 specularMapColor=TEXRD(specularSampler,vSpecularUV+uvOffset);specularColor=specularMapColor.rgb;
#ifdef GLOSSINESS
glossiness=glossiness*specularMapColor.a;
#endif
#endif
#endif
vec3 diffuseBase=vec3(0.,0.,0.);lightingInfo info;
#ifdef SPECULARTERM
vec3 specularBase=vec3(0.,0.,0.);
#endif
float shadow=1.;float aggShadow=0.;float numLights=0.;
#ifdef LIGHTMAP
vec4 lightmapColor=TEXRD(lightmapSampler,vLightmapUV+uvOffset);
#ifdef RGBDLIGHTMAP
lightmapColor.rgb=fromRGBD(lightmapColor);
#endif
lightmapColor.rgb*=vLightmapInfos.y;
#endif
#ifdef LIGHT0
#if defined(SHADOWONLY) || defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED0) && defined(LIGHTMAPNOSPECULAR0)
#else
vec4 diffuse0=light0.vLightDiffuse;
#define CUSTOM_LIGHT0_COLOR 
#if defined(PBR) && defined(CLUSTLIGHT0) && defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light0.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(
lightDataTexture0,
tileMaskTexture0,
light0.vLightData,
ivec2(light0.vSliceRanges[sliceIndex]),
viewDirectionW,
normalW,
vPositionW,
surfaceAlbedo,
reflectivityOut
#ifdef IRIDESCENCE
,iridescenceIntensity
#endif
#ifdef SS_TRANSLUCENCY
,subSurfaceOut
#endif
#ifdef SPECULARTERM
,AARoughnessFactors.x
#endif
#ifdef ANISOTROPIC
,anisotropicOut
#endif
#ifdef SHEEN
,sheenOut
#endif
#ifdef CLEARCOAT
,clearcoatOut
#endif
);}
#elif defined(PBR)
#ifdef SPOTLIGHT0
preInfo=computePointAndSpotPreLightingInfo(light0.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(POINTLIGHT0)
preInfo=computePointAndSpotPreLightingInfo(light0.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(HEMILIGHT0)
preInfo=computeHemisphericPreLightingInfo(light0.vLightData,viewDirectionW,normalW);
#elif defined(DIRLIGHT0)
preInfo=computeDirectionalPreLightingInfo(light0.vLightData,viewDirectionW,normalW);
#elif defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE0)
preInfo=computeAreaPreLightingInfoWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture0,viewDirectionW,normalW,vPositionW,light0.vLightData,light0.vLightWidth.xyz,light0.vLightHeight.xyz,roughness);
#else
preInfo=computeAreaPreLightingInfo(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light0.vLightData,light0.vLightWidth.xyz,light0.vLightHeight.xyz,roughness);
#endif
#endif
preInfo.NdotV=NdotV;
#ifdef SPOTLIGHT0
#ifdef LIGHT_FALLOFF_GLTF0
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light0.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE0
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light0.vLightDirection.xyz,preInfo.L,iesLightTexture0);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_GLTF(light0.vLightDirection.xyz,preInfo.L,light0.vLightFalloff.z,light0.vLightFalloff.w);
#endif
#elif defined(LIGHT_FALLOFF_PHYSICAL0)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#ifdef IESLIGHTTEXTURE0
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light0.vLightDirection.xyz,preInfo.L,iesLightTexture0);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Physical(light0.vLightDirection.xyz,preInfo.L,light0.vLightDirection.w);
#endif
#elif defined(LIGHT_FALLOFF_STANDARD0)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light0.vLightFalloff.x);
#ifdef IESLIGHTTEXTURE0
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light0.vLightDirection.xyz,preInfo.L,iesLightTexture0);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Standard(light0.vLightDirection.xyz,preInfo.L,light0.vLightDirection.w,light0.vLightData.w);
#endif
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light0.vLightFalloff.x,light0.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE0
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light0.vLightDirection.xyz,preInfo.L,iesLightTexture0);
#else
preInfo.attenuation*=computeDirectionalLightFalloff(light0.vLightDirection.xyz,preInfo.L,light0.vLightDirection.w,light0.vLightData.w,light0.vLightFalloff.z,light0.vLightFalloff.w);
#endif
#endif
#elif defined(POINTLIGHT0)
#ifdef LIGHT_FALLOFF_GLTF0
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light0.vLightFalloff.y);
#elif defined(LIGHT_FALLOFF_PHYSICAL0)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#elif defined(LIGHT_FALLOFF_STANDARD0)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light0.vLightFalloff.x);
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light0.vLightFalloff.x,light0.vLightFalloff.y);
#endif
#else
preInfo.attenuation=1.0;
#endif
#if defined(HEMILIGHT0)
preInfo.roughness=roughness;
#elif defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
preInfo.roughness=roughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(roughness,light0.vLightSpecular.a,preInfo.lightDistance);
#endif
preInfo.diffuseRoughness=diffuseRoughness;preInfo.surfaceAlbedo=surfaceAlbedo;
#ifdef IRIDESCENCE
preInfo.iridescenceIntensity=iridescenceIntensity;
#endif
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission=vec3(0.0);
#endif
#ifdef HEMILIGHT0
info.diffuse=computeHemisphericDiffuseLighting(preInfo,diffuse0.rgb,light0.vLightGround);
#elif defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.diffuse=computeAreaDiffuseLighting(preInfo,diffuse0.rgb);
#elif defined(SS_TRANSLUCENCY)
#ifndef SS_TRANSLUCENCY_LEGACY
info.diffuse=computeDiffuseLighting(preInfo,diffuse0.rgb)*(1.0-subSurfaceOut.translucencyIntensity);info.diffuseTransmission=computeDiffuseTransmittedLighting(preInfo,diffuse0.rgb,subSurfaceOut.transmittance); 
#else
info.diffuse=computeDiffuseTransmittedLighting(preInfo,diffuse0.rgb,subSurfaceOut.transmittance);
#endif
#else
info.diffuse=computeDiffuseLighting(preInfo,diffuse0.rgb);
#endif
#ifdef SPECULARTERM
#if defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.specular=computeAreaSpecularLighting(preInfo,light0.vLightSpecular.rgb,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#else
#if (CONDUCTOR_SPECULAR_MODEL==CONDUCTOR_SPECULAR_MODEL_OPENPBR)
{vec3 metalFresnel=reflectivityOut.specularWeight*getF82Specular(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90,reflectivityOut.roughness);vec3 dielectricFresnel=fresnelSchlickGGX(preInfo.VdotH,reflectivityOut.dielectricColorF0,reflectivityOut.colorReflectanceF90);coloredFresnel=mix(dielectricFresnel,metalFresnel,reflectivityOut.metallic);}
#else
coloredFresnel=fresnelSchlickGGX(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#endif
#ifndef LEGACY_SPECULAR_ENERGY_CONSERVATION
{float NdotH=dot(normalW,preInfo.H);vec3 fresnel=fresnelSchlickGGX(NdotH,vec3(reflectanceF0),specularEnvironmentR90);info.diffuse*=(vec3(1.0)-fresnel);}
#endif
#ifdef ANISOTROPIC
info.specular=computeAnisotropicSpecularLighting(preInfo,viewDirectionW,normalW,anisotropicOut.anisotropicTangent,anisotropicOut.anisotropicBitangent,anisotropicOut.anisotropy,clearcoatOut.specularEnvironmentR0,specularEnvironmentR90,AARoughnessFactors.x,diffuse0.rgb);
#else
info.specular=computeSpecularLighting(preInfo,normalW,clearcoatOut.specularEnvironmentR0,coloredFresnel,AARoughnessFactors.x,diffuse0.rgb);
#endif
#endif
#endif
#ifndef AREALIGHT0
#ifdef SHEEN
#ifdef SHEEN_LINKWITHALBEDO
preInfo.roughness=sheenOut.sheenIntensity;
#else
#ifdef HEMILIGHT0
preInfo.roughness=sheenOut.sheenRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(sheenOut.sheenRoughness,light0.vLightSpecular.a,preInfo.lightDistance);
#endif
#endif
info.sheen=computeSheenLighting(preInfo,normalW,sheenOut.sheenColor,specularEnvironmentR90,AARoughnessFactors.x,diffuse0.rgb);
#endif
#ifdef CLEARCOAT
#ifdef HEMILIGHT0
preInfo.roughness=clearcoatOut.clearCoatRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(clearcoatOut.clearCoatRoughness,light0.vLightSpecular.a,preInfo.lightDistance);
#endif
info.clearCoat=computeClearCoatLighting(preInfo,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatAARoughnessFactors.x,clearcoatOut.clearCoatIntensity,diffuse0.rgb);
#ifdef CLEARCOAT_TINT
absorption=computeClearCoatLightingAbsorption(clearcoatOut.clearCoatNdotVRefract,preInfo.L,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatColor,clearcoatOut.clearCoatThickness,clearcoatOut.clearCoatIntensity);info.diffuse*=absorption;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=absorption;
#endif
#ifdef SPECULARTERM
info.specular*=absorption;
#endif
#endif
info.diffuse*=info.clearCoat.w;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=info.clearCoat.w;
#endif
#ifdef SPECULARTERM
info.specular*=info.clearCoat.w;
#endif
#ifdef SHEEN
info.sheen*=info.clearCoat.w;
#endif
#endif
#endif
#else
#ifdef SPOTLIGHT0
#ifdef IESLIGHTTEXTURE0
info=computeIESSpotLighting(viewDirectionW,normalW,light0.vLightData,light0.vLightDirection,diffuse0.rgb,light0.vLightSpecular.rgb,diffuse0.a,glossiness,iesLightTexture0);
#else
info=computeSpotLighting(viewDirectionW,normalW,light0.vLightData,light0.vLightDirection,diffuse0.rgb,light0.vLightSpecular.rgb,diffuse0.a,glossiness);
#endif
#elif defined(HEMILIGHT0)
info=computeHemisphericLighting(viewDirectionW,normalW,light0.vLightData,diffuse0.rgb,light0.vLightSpecular.rgb,light0.vLightGround,glossiness);
#elif defined(POINTLIGHT0) || defined(DIRLIGHT0)
info=computeLighting(viewDirectionW,normalW,light0.vLightData,diffuse0.rgb,light0.vLightSpecular.rgb,diffuse0.a,glossiness);
#elif defined(AREALIGHT0) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE0)
info=computeAreaLightingWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture0,viewDirectionW,normalW,vPositionW,light0.vLightData.xyz,light0.vLightWidth.rgb,light0.vLightHeight.rgb,diffuse0.rgb,light0.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#else
info=computeAreaLighting(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light0.vLightData.xyz,light0.vLightWidth.rgb,light0.vLightHeight.rgb,diffuse0.rgb,light0.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#endif
);
#elif defined(CLUSTLIGHT0) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light0.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(lightDataTexture0,tileMaskTexture0,viewDirectionW,normalW,light0.vLightData,ivec2(light0.vSliceRanges[sliceIndex]),glossiness);}
#endif
#endif
#ifdef PROJECTEDLIGHTTEXTURE0
info.diffuse*=computeProjectionTextureDiffuseLighting(projectionLightTexture0,textureProjectionMatrix0,vPositionW);
#endif
#endif
#ifdef SHADOW0
#ifdef SHADOWCSM0
vec4 here0=vec4(vPositionW,1.);float ahead0=dot(vec4(view[0].z,view[1].z,view[2].z,view[3].z),here0);
for (int i=0; i<SHADOWCSMNUM_CASCADES0; i++)
{
#ifdef SHADOWCSM_RIGHTHANDED0
diff0=viewFrustumZ0[i]+ahead0;
#else
diff0=viewFrustumZ0[i]-ahead0;
#endif
if (diff0>=0.) {index0=i;break;}}
#ifdef SHADOWCSMUSESHADOWMAXZ0
// what the sun does not reach needs no shadow
#ifdef SPECULARTERM
if (index0>=0 && (any(notEqual(info.diffuse,vec3(0.))) || any(notEqual(info.specular*specularColor,vec3(0.)))))
#else
if (index0>=0 && any(notEqual(info.diffuse,vec3(0.))))
#endif
#endif
{
vec4 lit0=lightMatrix0[index0]*here0;float deep0=(lit0.z+light0.depthValues.x)/light0.depthValues.y;
#if defined(SHADOWPCF0)
#if defined(SHADOWLOWQUALITY0)
shadow=computeShadowWithCSMPCF1(float(index0),lit0,deep0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY0)
shadow=computeShadowWithCSMPCF3(float(index0),lit0,deep0,shadowTexture0,SCMAP,light0.shadowsInfo.x,light0.shadowsInfo.w);
#else
shadow=computeShadowWithCSMPCF5(float(index0),lit0,deep0,shadowTexture0,SCMAP,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS0)
#if defined(SHADOWLOWQUALITY0)
shadow=computeShadowWithCSMPCSS16(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#elif defined(SHADOWMEDIUMQUALITY0)
shadow=computeShadowWithCSMPCSS32(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#else
shadow=computeShadowWithCSMPCSS64(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#endif
#else
shadow=computeShadowCSM(float(index0),lit0,deep0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#ifdef SHADOWCSMDEBUG0
shadowDebug0=vec3(shadow)*vCascadeColorsMultiplier0[index0];
#endif
#ifndef SHADOWCSMNOBLEND0
float frustumLength=frustumLengths0[index0];float diffRatio=clamp(diff0/frustumLength,0.,1.)*cascadeBlendFactor0;if (index0<(SHADOWCSMNUM_CASCADES0-1) && diffRatio<1.)
{index0+=1;float nextShadow=0.;lit0=lightMatrix0[index0]*here0;deep0=(lit0.z+light0.depthValues.x)/light0.depthValues.y;
#if defined(SHADOWPCF0)
#if defined(SHADOWLOWQUALITY0)
nextShadow=computeShadowWithCSMPCF1(float(index0),lit0,deep0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY0)
nextShadow=computeShadowWithCSMPCF3(float(index0),lit0,deep0,shadowTexture0,SCMAP,light0.shadowsInfo.x,light0.shadowsInfo.w);
#else
nextShadow=computeShadowWithCSMPCF5(float(index0),lit0,deep0,shadowTexture0,SCMAP,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS0)
#if defined(SHADOWLOWQUALITY0)
nextShadow=computeShadowWithCSMPCSS16(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#elif defined(SHADOWMEDIUMQUALITY0)
nextShadow=computeShadowWithCSMPCSS32(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#else
nextShadow=computeShadowWithCSMPCSS64(float(index0),lit0,deep0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w,lightSizeUVCorrection0[index0],depthCorrection0[index0],penumbraDarkness0);
#endif
#else
nextShadow=computeShadowCSM(float(index0),lit0,deep0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
shadow=mix(nextShadow,shadow,diffRatio);
#ifdef SHADOWCSMDEBUG0
shadowDebug0=mix(vec3(nextShadow)*vCascadeColorsMultiplier0[index0],shadowDebug0,diffRatio);
#endif
}
#endif
}
#elif defined(SHADOWCLOSEESM0)
#if defined(SHADOWCUBE0)
shadow=computeShadowWithCloseESMCube(vPositionW,light0.vLightData.xyz,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.z,light0.depthValues);
#else
shadow=computeShadowWithCloseESM(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.z,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWESM0)
#if defined(SHADOWCUBE0)
shadow=computeShadowWithESMCube(vPositionW,light0.vLightData.xyz,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.z,light0.depthValues);
#else
shadow=computeShadowWithESM(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.z,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWPOISSON0)
#if defined(SHADOWCUBE0)
shadow=computeShadowWithPoissonSamplingCube(vPositionW,light0.vLightData.xyz,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.x,light0.depthValues);
#else
shadow=computeShadowWithPoissonSampling(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWPCF0)
#if defined(SHADOWLOWQUALITY0)
shadow=computeShadowWithPCF1(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY0)
shadow=computeShadowWithPCF3(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.yz,light0.shadowsInfo.x,light0.shadowsInfo.w);
#else
shadow=computeShadowWithPCF5(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.yz,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS0)
#if defined(SHADOWLOWQUALITY0)
shadow=computeShadowWithPCSS16(vPositionFromLight0,vDepthMetric0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY0)
shadow=computeShadowWithPCSS32(vPositionFromLight0,vDepthMetric0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w);
#else
shadow=computeShadowWithPCSS64(vPositionFromLight0,vDepthMetric0,depthTexture0,shadowTexture0,light0.shadowsInfo.y,light0.shadowsInfo.z,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#else
#if defined(SHADOWCUBE0)
shadow=computeShadowCube(vPositionW,light0.vLightData.xyz,shadowTexture0,light0.shadowsInfo.x,light0.depthValues);
#else
shadow=computeShadow(vPositionFromLight0,vDepthMetric0,shadowTexture0,light0.shadowsInfo.x,light0.shadowsInfo.w);
#endif
#endif
#ifdef SHADOWONLY
#ifndef SHADOWINUSE
#define SHADOWINUSE
#endif
globalShadow+=shadow;shadowLightCount+=1.0;
#endif
#else
shadow=1.;
#endif
aggShadow+=shadow;numLights+=1.0;
#ifndef SHADOWONLY
#ifdef CUSTOMUSERLIGHTING
diffuseBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow);
#ifdef SPECULARTERM
specularBase+=computeCustomSpecularLighting(info,specularBase,shadow);
#endif
#elif defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED0)
diffuseBase+=lightmapColor.rgb*shadow;
#ifdef SPECULARTERM
#ifndef LIGHTMAPNOSPECULAR0
specularBase+=info.specular*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef CLEARCOAT
#ifndef LIGHTMAPNOSPECULAR0
clearCoatBase+=info.clearCoat.rgb*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef SHEEN
#ifndef LIGHTMAPNOSPECULAR0
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#else
#ifdef SHADOWCSMDEBUG0
diffuseBase+=info.diffuse*shadowDebug0;
#else
diffuseBase+=info.diffuse*shadow;
#endif
#ifdef SS_TRANSLUCENCY
diffuseTransmissionBase+=info.diffuseTransmission*shadow;
#endif
#ifdef SPECULARTERM
specularBase+=info.specular*shadow;
#endif
#ifdef CLEARCOAT
clearCoatBase+=info.clearCoat.rgb*shadow;
#endif
#ifdef SHEEN
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#endif
#endif

#ifdef LIGHT1
#if defined(SHADOWONLY) || defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED1) && defined(LIGHTMAPNOSPECULAR1)
#else
vec4 diffuse1=light1.vLightDiffuse;
#define CUSTOM_LIGHT1_COLOR 
#if defined(PBR) && defined(CLUSTLIGHT1) && defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light1.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(
lightDataTexture1,
tileMaskTexture1,
light1.vLightData,
ivec2(light1.vSliceRanges[sliceIndex]),
viewDirectionW,
normalW,
vPositionW,
surfaceAlbedo,
reflectivityOut
#ifdef IRIDESCENCE
,iridescenceIntensity
#endif
#ifdef SS_TRANSLUCENCY
,subSurfaceOut
#endif
#ifdef SPECULARTERM
,AARoughnessFactors.x
#endif
#ifdef ANISOTROPIC
,anisotropicOut
#endif
#ifdef SHEEN
,sheenOut
#endif
#ifdef CLEARCOAT
,clearcoatOut
#endif
);}
#elif defined(PBR)
#ifdef SPOTLIGHT1
preInfo=computePointAndSpotPreLightingInfo(light1.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(POINTLIGHT1)
preInfo=computePointAndSpotPreLightingInfo(light1.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(HEMILIGHT1)
preInfo=computeHemisphericPreLightingInfo(light1.vLightData,viewDirectionW,normalW);
#elif defined(DIRLIGHT1)
preInfo=computeDirectionalPreLightingInfo(light1.vLightData,viewDirectionW,normalW);
#elif defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE1)
preInfo=computeAreaPreLightingInfoWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture1,viewDirectionW,normalW,vPositionW,light1.vLightData,light1.vLightWidth.xyz,light1.vLightHeight.xyz,roughness);
#else
preInfo=computeAreaPreLightingInfo(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light1.vLightData,light1.vLightWidth.xyz,light1.vLightHeight.xyz,roughness);
#endif
#endif
preInfo.NdotV=NdotV;
#ifdef SPOTLIGHT1
#ifdef LIGHT_FALLOFF_GLTF1
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light1.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE1
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light1.vLightDirection.xyz,preInfo.L,iesLightTexture1);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_GLTF(light1.vLightDirection.xyz,preInfo.L,light1.vLightFalloff.z,light1.vLightFalloff.w);
#endif
#elif defined(LIGHT_FALLOFF_PHYSICAL1)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#ifdef IESLIGHTTEXTURE1
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light1.vLightDirection.xyz,preInfo.L,iesLightTexture1);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Physical(light1.vLightDirection.xyz,preInfo.L,light1.vLightDirection.w);
#endif
#elif defined(LIGHT_FALLOFF_STANDARD1)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light1.vLightFalloff.x);
#ifdef IESLIGHTTEXTURE1
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light1.vLightDirection.xyz,preInfo.L,iesLightTexture1);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Standard(light1.vLightDirection.xyz,preInfo.L,light1.vLightDirection.w,light1.vLightData.w);
#endif
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light1.vLightFalloff.x,light1.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE1
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light1.vLightDirection.xyz,preInfo.L,iesLightTexture1);
#else
preInfo.attenuation*=computeDirectionalLightFalloff(light1.vLightDirection.xyz,preInfo.L,light1.vLightDirection.w,light1.vLightData.w,light1.vLightFalloff.z,light1.vLightFalloff.w);
#endif
#endif
#elif defined(POINTLIGHT1)
#ifdef LIGHT_FALLOFF_GLTF1
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light1.vLightFalloff.y);
#elif defined(LIGHT_FALLOFF_PHYSICAL1)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#elif defined(LIGHT_FALLOFF_STANDARD1)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light1.vLightFalloff.x);
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light1.vLightFalloff.x,light1.vLightFalloff.y);
#endif
#else
preInfo.attenuation=1.0;
#endif
#if defined(HEMILIGHT1)
preInfo.roughness=roughness;
#elif defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
preInfo.roughness=roughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(roughness,light1.vLightSpecular.a,preInfo.lightDistance);
#endif
preInfo.diffuseRoughness=diffuseRoughness;preInfo.surfaceAlbedo=surfaceAlbedo;
#ifdef IRIDESCENCE
preInfo.iridescenceIntensity=iridescenceIntensity;
#endif
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission=vec3(0.0);
#endif
#ifdef HEMILIGHT1
info.diffuse=computeHemisphericDiffuseLighting(preInfo,diffuse1.rgb,light1.vLightGround);
#elif defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.diffuse=computeAreaDiffuseLighting(preInfo,diffuse1.rgb);
#elif defined(SS_TRANSLUCENCY)
#ifndef SS_TRANSLUCENCY_LEGACY
info.diffuse=computeDiffuseLighting(preInfo,diffuse1.rgb)*(1.0-subSurfaceOut.translucencyIntensity);info.diffuseTransmission=computeDiffuseTransmittedLighting(preInfo,diffuse1.rgb,subSurfaceOut.transmittance); 
#else
info.diffuse=computeDiffuseTransmittedLighting(preInfo,diffuse1.rgb,subSurfaceOut.transmittance);
#endif
#else
info.diffuse=computeDiffuseLighting(preInfo,diffuse1.rgb);
#endif
#ifdef SPECULARTERM
#if defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.specular=computeAreaSpecularLighting(preInfo,light1.vLightSpecular.rgb,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#else
#if (CONDUCTOR_SPECULAR_MODEL==CONDUCTOR_SPECULAR_MODEL_OPENPBR)
{vec3 metalFresnel=reflectivityOut.specularWeight*getF82Specular(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90,reflectivityOut.roughness);vec3 dielectricFresnel=fresnelSchlickGGX(preInfo.VdotH,reflectivityOut.dielectricColorF0,reflectivityOut.colorReflectanceF90);coloredFresnel=mix(dielectricFresnel,metalFresnel,reflectivityOut.metallic);}
#else
coloredFresnel=fresnelSchlickGGX(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#endif
#ifndef LEGACY_SPECULAR_ENERGY_CONSERVATION
{float NdotH=dot(normalW,preInfo.H);vec3 fresnel=fresnelSchlickGGX(NdotH,vec3(reflectanceF0),specularEnvironmentR90);info.diffuse*=(vec3(1.0)-fresnel);}
#endif
#ifdef ANISOTROPIC
info.specular=computeAnisotropicSpecularLighting(preInfo,viewDirectionW,normalW,anisotropicOut.anisotropicTangent,anisotropicOut.anisotropicBitangent,anisotropicOut.anisotropy,clearcoatOut.specularEnvironmentR0,specularEnvironmentR90,AARoughnessFactors.x,diffuse1.rgb);
#else
info.specular=computeSpecularLighting(preInfo,normalW,clearcoatOut.specularEnvironmentR0,coloredFresnel,AARoughnessFactors.x,diffuse1.rgb);
#endif
#endif
#endif
#ifndef AREALIGHT1
#ifdef SHEEN
#ifdef SHEEN_LINKWITHALBEDO
preInfo.roughness=sheenOut.sheenIntensity;
#else
#ifdef HEMILIGHT1
preInfo.roughness=sheenOut.sheenRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(sheenOut.sheenRoughness,light1.vLightSpecular.a,preInfo.lightDistance);
#endif
#endif
info.sheen=computeSheenLighting(preInfo,normalW,sheenOut.sheenColor,specularEnvironmentR90,AARoughnessFactors.x,diffuse1.rgb);
#endif
#ifdef CLEARCOAT
#ifdef HEMILIGHT1
preInfo.roughness=clearcoatOut.clearCoatRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(clearcoatOut.clearCoatRoughness,light1.vLightSpecular.a,preInfo.lightDistance);
#endif
info.clearCoat=computeClearCoatLighting(preInfo,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatAARoughnessFactors.x,clearcoatOut.clearCoatIntensity,diffuse1.rgb);
#ifdef CLEARCOAT_TINT
absorption=computeClearCoatLightingAbsorption(clearcoatOut.clearCoatNdotVRefract,preInfo.L,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatColor,clearcoatOut.clearCoatThickness,clearcoatOut.clearCoatIntensity);info.diffuse*=absorption;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=absorption;
#endif
#ifdef SPECULARTERM
info.specular*=absorption;
#endif
#endif
info.diffuse*=info.clearCoat.w;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=info.clearCoat.w;
#endif
#ifdef SPECULARTERM
info.specular*=info.clearCoat.w;
#endif
#ifdef SHEEN
info.sheen*=info.clearCoat.w;
#endif
#endif
#endif
#else
#ifdef SPOTLIGHT1
#ifdef IESLIGHTTEXTURE1
info=computeIESSpotLighting(viewDirectionW,normalW,light1.vLightData,light1.vLightDirection,diffuse1.rgb,light1.vLightSpecular.rgb,diffuse1.a,glossiness,iesLightTexture1);
#else
info=computeSpotLighting(viewDirectionW,normalW,light1.vLightData,light1.vLightDirection,diffuse1.rgb,light1.vLightSpecular.rgb,diffuse1.a,glossiness);
#endif
#elif defined(HEMILIGHT1)
info=computeHemisphericLighting(viewDirectionW,normalW,light1.vLightData,diffuse1.rgb,light1.vLightSpecular.rgb,light1.vLightGround,glossiness);
#elif defined(POINTLIGHT1) || defined(DIRLIGHT1)
info=computeLighting(viewDirectionW,normalW,light1.vLightData,diffuse1.rgb,light1.vLightSpecular.rgb,diffuse1.a,glossiness);
#elif defined(AREALIGHT1) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE1)
info=computeAreaLightingWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture1,viewDirectionW,normalW,vPositionW,light1.vLightData.xyz,light1.vLightWidth.rgb,light1.vLightHeight.rgb,diffuse1.rgb,light1.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#else
info=computeAreaLighting(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light1.vLightData.xyz,light1.vLightWidth.rgb,light1.vLightHeight.rgb,diffuse1.rgb,light1.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#endif
);
#elif defined(CLUSTLIGHT1) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light1.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(lightDataTexture1,tileMaskTexture1,viewDirectionW,normalW,light1.vLightData,ivec2(light1.vSliceRanges[sliceIndex]),glossiness);}
#endif
#endif
#ifdef PROJECTEDLIGHTTEXTURE1
info.diffuse*=computeProjectionTextureDiffuseLighting(projectionLightTexture1,textureProjectionMatrix1,vPositionW);
#endif
#endif
#ifdef SHADOW1
#ifdef SHADOWCSM1
for (int i=0; i<SHADOWCSMNUM_CASCADES1; i++)
{
#ifdef SHADOWCSM_RIGHTHANDED1
diff1=viewFrustumZ1[i]+vPositionFromCamera1.z;
#else
diff1=viewFrustumZ1[i]-vPositionFromCamera1.z;
#endif
if (diff1>=0.) {index1=i;break;}}
#ifdef SHADOWCSMUSESHADOWMAXZ1
if (index1>=0)
#endif
{
#if defined(SHADOWPCF1)
#if defined(SHADOWLOWQUALITY1)
shadow=computeShadowWithCSMPCF1(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY1)
shadow=computeShadowWithCSMPCF3(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#else
shadow=computeShadowWithCSMPCF5(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS1)
#if defined(SHADOWLOWQUALITY1)
shadow=computeShadowWithCSMPCSS16(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#elif defined(SHADOWMEDIUMQUALITY1)
shadow=computeShadowWithCSMPCSS32(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#else
shadow=computeShadowWithCSMPCSS64(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#endif
#else
shadow=computeShadowCSM(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#ifdef SHADOWCSMDEBUG1
shadowDebug1=vec3(shadow)*vCascadeColorsMultiplier1[index1];
#endif
#ifndef SHADOWCSMNOBLEND1
float frustumLength=frustumLengths1[index1];float diffRatio=clamp(diff1/frustumLength,0.,1.)*cascadeBlendFactor1;if (index1<(SHADOWCSMNUM_CASCADES1-1) && diffRatio<1.)
{index1+=1;float nextShadow=0.;
#if defined(SHADOWPCF1)
#if defined(SHADOWLOWQUALITY1)
nextShadow=computeShadowWithCSMPCF1(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY1)
nextShadow=computeShadowWithCSMPCF3(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#else
nextShadow=computeShadowWithCSMPCF5(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS1)
#if defined(SHADOWLOWQUALITY1)
nextShadow=computeShadowWithCSMPCSS16(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#elif defined(SHADOWMEDIUMQUALITY1)
nextShadow=computeShadowWithCSMPCSS32(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#else
nextShadow=computeShadowWithCSMPCSS64(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w,lightSizeUVCorrection1[index1],depthCorrection1[index1],penumbraDarkness1);
#endif
#else
nextShadow=computeShadowCSM(float(index1),vPositionFromLight1[index1],vDepthMetric1[index1],shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
shadow=mix(nextShadow,shadow,diffRatio);
#ifdef SHADOWCSMDEBUG1
shadowDebug1=mix(vec3(nextShadow)*vCascadeColorsMultiplier1[index1],shadowDebug1,diffRatio);
#endif
}
#endif
}
#elif defined(SHADOWCLOSEESM1)
#if defined(SHADOWCUBE1)
shadow=computeShadowWithCloseESMCube(vPositionW,light1.vLightData.xyz,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.z,light1.depthValues);
#else
shadow=computeShadowWithCloseESM(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.z,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWESM1)
#if defined(SHADOWCUBE1)
shadow=computeShadowWithESMCube(vPositionW,light1.vLightData.xyz,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.z,light1.depthValues);
#else
shadow=computeShadowWithESM(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.z,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWPOISSON1)
#if defined(SHADOWCUBE1)
shadow=computeShadowWithPoissonSamplingCube(vPositionW,light1.vLightData.xyz,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.x,light1.depthValues);
#else
shadow=computeShadowWithPoissonSampling(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWPCF1)
#if defined(SHADOWLOWQUALITY1)
shadow=computeShadowWithPCF1(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY1)
shadow=computeShadowWithPCF3(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#else
shadow=computeShadowWithPCF5(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.yz,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS1)
#if defined(SHADOWLOWQUALITY1)
shadow=computeShadowWithPCSS16(vPositionFromLight1,vDepthMetric1,depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY1)
shadow=computeShadowWithPCSS32(vPositionFromLight1,vDepthMetric1,depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w);
#else
shadow=computeShadowWithPCSS64(vPositionFromLight1,vDepthMetric1,depthTexture1,shadowTexture1,light1.shadowsInfo.y,light1.shadowsInfo.z,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#else
#if defined(SHADOWCUBE1)
shadow=computeShadowCube(vPositionW,light1.vLightData.xyz,shadowTexture1,light1.shadowsInfo.x,light1.depthValues);
#else
shadow=computeShadow(vPositionFromLight1,vDepthMetric1,shadowTexture1,light1.shadowsInfo.x,light1.shadowsInfo.w);
#endif
#endif
#ifdef SHADOWONLY
#ifndef SHADOWINUSE
#define SHADOWINUSE
#endif
globalShadow+=shadow;shadowLightCount+=1.0;
#endif
#else
shadow=1.;
#endif
aggShadow+=shadow;numLights+=1.0;
#ifndef SHADOWONLY
#ifdef CUSTOMUSERLIGHTING
diffuseBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow);
#ifdef SPECULARTERM
specularBase+=computeCustomSpecularLighting(info,specularBase,shadow);
#endif
#elif defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED1)
diffuseBase+=lightmapColor.rgb*shadow;
#ifdef SPECULARTERM
#ifndef LIGHTMAPNOSPECULAR1
specularBase+=info.specular*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef CLEARCOAT
#ifndef LIGHTMAPNOSPECULAR1
clearCoatBase+=info.clearCoat.rgb*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef SHEEN
#ifndef LIGHTMAPNOSPECULAR1
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#else
#ifdef SHADOWCSMDEBUG1
diffuseBase+=info.diffuse*shadowDebug1;
#else
diffuseBase+=info.diffuse*shadow;
#endif
#ifdef SS_TRANSLUCENCY
diffuseTransmissionBase+=info.diffuseTransmission*shadow;
#endif
#ifdef SPECULARTERM
specularBase+=info.specular*shadow;
#endif
#ifdef CLEARCOAT
clearCoatBase+=info.clearCoat.rgb*shadow;
#endif
#ifdef SHEEN
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#endif
#endif

#ifdef LIGHT2
#if defined(SHADOWONLY) || defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED2) && defined(LIGHTMAPNOSPECULAR2)
#else
vec4 diffuse2=light2.vLightDiffuse;
#define CUSTOM_LIGHT2_COLOR 
#if defined(PBR) && defined(CLUSTLIGHT2) && defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light2.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(
lightDataTexture2,
tileMaskTexture2,
light2.vLightData,
ivec2(light2.vSliceRanges[sliceIndex]),
viewDirectionW,
normalW,
vPositionW,
surfaceAlbedo,
reflectivityOut
#ifdef IRIDESCENCE
,iridescenceIntensity
#endif
#ifdef SS_TRANSLUCENCY
,subSurfaceOut
#endif
#ifdef SPECULARTERM
,AARoughnessFactors.x
#endif
#ifdef ANISOTROPIC
,anisotropicOut
#endif
#ifdef SHEEN
,sheenOut
#endif
#ifdef CLEARCOAT
,clearcoatOut
#endif
);}
#elif defined(PBR)
#ifdef SPOTLIGHT2
preInfo=computePointAndSpotPreLightingInfo(light2.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(POINTLIGHT2)
preInfo=computePointAndSpotPreLightingInfo(light2.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(HEMILIGHT2)
preInfo=computeHemisphericPreLightingInfo(light2.vLightData,viewDirectionW,normalW);
#elif defined(DIRLIGHT2)
preInfo=computeDirectionalPreLightingInfo(light2.vLightData,viewDirectionW,normalW);
#elif defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE2)
preInfo=computeAreaPreLightingInfoWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture2,viewDirectionW,normalW,vPositionW,light2.vLightData,light2.vLightWidth.xyz,light2.vLightHeight.xyz,roughness);
#else
preInfo=computeAreaPreLightingInfo(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light2.vLightData,light2.vLightWidth.xyz,light2.vLightHeight.xyz,roughness);
#endif
#endif
preInfo.NdotV=NdotV;
#ifdef SPOTLIGHT2
#ifdef LIGHT_FALLOFF_GLTF2
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light2.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE2
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light2.vLightDirection.xyz,preInfo.L,iesLightTexture2);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_GLTF(light2.vLightDirection.xyz,preInfo.L,light2.vLightFalloff.z,light2.vLightFalloff.w);
#endif
#elif defined(LIGHT_FALLOFF_PHYSICAL2)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#ifdef IESLIGHTTEXTURE2
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light2.vLightDirection.xyz,preInfo.L,iesLightTexture2);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Physical(light2.vLightDirection.xyz,preInfo.L,light2.vLightDirection.w);
#endif
#elif defined(LIGHT_FALLOFF_STANDARD2)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light2.vLightFalloff.x);
#ifdef IESLIGHTTEXTURE2
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light2.vLightDirection.xyz,preInfo.L,iesLightTexture2);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Standard(light2.vLightDirection.xyz,preInfo.L,light2.vLightDirection.w,light2.vLightData.w);
#endif
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light2.vLightFalloff.x,light2.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE2
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light2.vLightDirection.xyz,preInfo.L,iesLightTexture2);
#else
preInfo.attenuation*=computeDirectionalLightFalloff(light2.vLightDirection.xyz,preInfo.L,light2.vLightDirection.w,light2.vLightData.w,light2.vLightFalloff.z,light2.vLightFalloff.w);
#endif
#endif
#elif defined(POINTLIGHT2)
#ifdef LIGHT_FALLOFF_GLTF2
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light2.vLightFalloff.y);
#elif defined(LIGHT_FALLOFF_PHYSICAL2)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#elif defined(LIGHT_FALLOFF_STANDARD2)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light2.vLightFalloff.x);
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light2.vLightFalloff.x,light2.vLightFalloff.y);
#endif
#else
preInfo.attenuation=1.0;
#endif
#if defined(HEMILIGHT2)
preInfo.roughness=roughness;
#elif defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
preInfo.roughness=roughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(roughness,light2.vLightSpecular.a,preInfo.lightDistance);
#endif
preInfo.diffuseRoughness=diffuseRoughness;preInfo.surfaceAlbedo=surfaceAlbedo;
#ifdef IRIDESCENCE
preInfo.iridescenceIntensity=iridescenceIntensity;
#endif
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission=vec3(0.0);
#endif
#ifdef HEMILIGHT2
info.diffuse=computeHemisphericDiffuseLighting(preInfo,diffuse2.rgb,light2.vLightGround);
#elif defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.diffuse=computeAreaDiffuseLighting(preInfo,diffuse2.rgb);
#elif defined(SS_TRANSLUCENCY)
#ifndef SS_TRANSLUCENCY_LEGACY
info.diffuse=computeDiffuseLighting(preInfo,diffuse2.rgb)*(1.0-subSurfaceOut.translucencyIntensity);info.diffuseTransmission=computeDiffuseTransmittedLighting(preInfo,diffuse2.rgb,subSurfaceOut.transmittance); 
#else
info.diffuse=computeDiffuseTransmittedLighting(preInfo,diffuse2.rgb,subSurfaceOut.transmittance);
#endif
#else
info.diffuse=computeDiffuseLighting(preInfo,diffuse2.rgb);
#endif
#ifdef SPECULARTERM
#if defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.specular=computeAreaSpecularLighting(preInfo,light2.vLightSpecular.rgb,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#else
#if (CONDUCTOR_SPECULAR_MODEL==CONDUCTOR_SPECULAR_MODEL_OPENPBR)
{vec3 metalFresnel=reflectivityOut.specularWeight*getF82Specular(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90,reflectivityOut.roughness);vec3 dielectricFresnel=fresnelSchlickGGX(preInfo.VdotH,reflectivityOut.dielectricColorF0,reflectivityOut.colorReflectanceF90);coloredFresnel=mix(dielectricFresnel,metalFresnel,reflectivityOut.metallic);}
#else
coloredFresnel=fresnelSchlickGGX(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#endif
#ifndef LEGACY_SPECULAR_ENERGY_CONSERVATION
{float NdotH=dot(normalW,preInfo.H);vec3 fresnel=fresnelSchlickGGX(NdotH,vec3(reflectanceF0),specularEnvironmentR90);info.diffuse*=(vec3(1.0)-fresnel);}
#endif
#ifdef ANISOTROPIC
info.specular=computeAnisotropicSpecularLighting(preInfo,viewDirectionW,normalW,anisotropicOut.anisotropicTangent,anisotropicOut.anisotropicBitangent,anisotropicOut.anisotropy,clearcoatOut.specularEnvironmentR0,specularEnvironmentR90,AARoughnessFactors.x,diffuse2.rgb);
#else
info.specular=computeSpecularLighting(preInfo,normalW,clearcoatOut.specularEnvironmentR0,coloredFresnel,AARoughnessFactors.x,diffuse2.rgb);
#endif
#endif
#endif
#ifndef AREALIGHT2
#ifdef SHEEN
#ifdef SHEEN_LINKWITHALBEDO
preInfo.roughness=sheenOut.sheenIntensity;
#else
#ifdef HEMILIGHT2
preInfo.roughness=sheenOut.sheenRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(sheenOut.sheenRoughness,light2.vLightSpecular.a,preInfo.lightDistance);
#endif
#endif
info.sheen=computeSheenLighting(preInfo,normalW,sheenOut.sheenColor,specularEnvironmentR90,AARoughnessFactors.x,diffuse2.rgb);
#endif
#ifdef CLEARCOAT
#ifdef HEMILIGHT2
preInfo.roughness=clearcoatOut.clearCoatRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(clearcoatOut.clearCoatRoughness,light2.vLightSpecular.a,preInfo.lightDistance);
#endif
info.clearCoat=computeClearCoatLighting(preInfo,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatAARoughnessFactors.x,clearcoatOut.clearCoatIntensity,diffuse2.rgb);
#ifdef CLEARCOAT_TINT
absorption=computeClearCoatLightingAbsorption(clearcoatOut.clearCoatNdotVRefract,preInfo.L,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatColor,clearcoatOut.clearCoatThickness,clearcoatOut.clearCoatIntensity);info.diffuse*=absorption;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=absorption;
#endif
#ifdef SPECULARTERM
info.specular*=absorption;
#endif
#endif
info.diffuse*=info.clearCoat.w;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=info.clearCoat.w;
#endif
#ifdef SPECULARTERM
info.specular*=info.clearCoat.w;
#endif
#ifdef SHEEN
info.sheen*=info.clearCoat.w;
#endif
#endif
#endif
#else
#ifdef SPOTLIGHT2
#ifdef IESLIGHTTEXTURE2
info=computeIESSpotLighting(viewDirectionW,normalW,light2.vLightData,light2.vLightDirection,diffuse2.rgb,light2.vLightSpecular.rgb,diffuse2.a,glossiness,iesLightTexture2);
#else
info=computeSpotLighting(viewDirectionW,normalW,light2.vLightData,light2.vLightDirection,diffuse2.rgb,light2.vLightSpecular.rgb,diffuse2.a,glossiness);
#endif
#elif defined(HEMILIGHT2)
info=computeHemisphericLighting(viewDirectionW,normalW,light2.vLightData,diffuse2.rgb,light2.vLightSpecular.rgb,light2.vLightGround,glossiness);
#elif defined(POINTLIGHT2) || defined(DIRLIGHT2)
info=computeLighting(viewDirectionW,normalW,light2.vLightData,diffuse2.rgb,light2.vLightSpecular.rgb,diffuse2.a,glossiness);
#elif defined(AREALIGHT2) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE2)
info=computeAreaLightingWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture2,viewDirectionW,normalW,vPositionW,light2.vLightData.xyz,light2.vLightWidth.rgb,light2.vLightHeight.rgb,diffuse2.rgb,light2.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#else
info=computeAreaLighting(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light2.vLightData.xyz,light2.vLightWidth.rgb,light2.vLightHeight.rgb,diffuse2.rgb,light2.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#endif
);
#elif defined(CLUSTLIGHT2) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light2.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(lightDataTexture2,tileMaskTexture2,viewDirectionW,normalW,light2.vLightData,ivec2(light2.vSliceRanges[sliceIndex]),glossiness);}
#endif
#endif
#ifdef PROJECTEDLIGHTTEXTURE2
info.diffuse*=computeProjectionTextureDiffuseLighting(projectionLightTexture2,textureProjectionMatrix2,vPositionW);
#endif
#endif
#ifdef SHADOW2
#ifdef SHADOWCSM2
for (int i=0; i<SHADOWCSMNUM_CASCADES2; i++)
{
#ifdef SHADOWCSM_RIGHTHANDED2
diff2=viewFrustumZ2[i]+vPositionFromCamera2.z;
#else
diff2=viewFrustumZ2[i]-vPositionFromCamera2.z;
#endif
if (diff2>=0.) {index2=i;break;}}
#ifdef SHADOWCSMUSESHADOWMAXZ2
if (index2>=0)
#endif
{
#if defined(SHADOWPCF2)
#if defined(SHADOWLOWQUALITY2)
shadow=computeShadowWithCSMPCF1(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY2)
shadow=computeShadowWithCSMPCF3(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#else
shadow=computeShadowWithCSMPCF5(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS2)
#if defined(SHADOWLOWQUALITY2)
shadow=computeShadowWithCSMPCSS16(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#elif defined(SHADOWMEDIUMQUALITY2)
shadow=computeShadowWithCSMPCSS32(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#else
shadow=computeShadowWithCSMPCSS64(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#endif
#else
shadow=computeShadowCSM(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#ifdef SHADOWCSMDEBUG2
shadowDebug2=vec3(shadow)*vCascadeColorsMultiplier2[index2];
#endif
#ifndef SHADOWCSMNOBLEND2
float frustumLength=frustumLengths2[index2];float diffRatio=clamp(diff2/frustumLength,0.,1.)*cascadeBlendFactor2;if (index2<(SHADOWCSMNUM_CASCADES2-1) && diffRatio<1.)
{index2+=1;float nextShadow=0.;
#if defined(SHADOWPCF2)
#if defined(SHADOWLOWQUALITY2)
nextShadow=computeShadowWithCSMPCF1(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY2)
nextShadow=computeShadowWithCSMPCF3(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#else
nextShadow=computeShadowWithCSMPCF5(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS2)
#if defined(SHADOWLOWQUALITY2)
nextShadow=computeShadowWithCSMPCSS16(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#elif defined(SHADOWMEDIUMQUALITY2)
nextShadow=computeShadowWithCSMPCSS32(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#else
nextShadow=computeShadowWithCSMPCSS64(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w,lightSizeUVCorrection2[index2],depthCorrection2[index2],penumbraDarkness2);
#endif
#else
nextShadow=computeShadowCSM(float(index2),vPositionFromLight2[index2],vDepthMetric2[index2],shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
shadow=mix(nextShadow,shadow,diffRatio);
#ifdef SHADOWCSMDEBUG2
shadowDebug2=mix(vec3(nextShadow)*vCascadeColorsMultiplier2[index2],shadowDebug2,diffRatio);
#endif
}
#endif
}
#elif defined(SHADOWCLOSEESM2)
#if defined(SHADOWCUBE2)
shadow=computeShadowWithCloseESMCube(vPositionW,light2.vLightData.xyz,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.z,light2.depthValues);
#else
shadow=computeShadowWithCloseESM(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.z,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWESM2)
#if defined(SHADOWCUBE2)
shadow=computeShadowWithESMCube(vPositionW,light2.vLightData.xyz,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.z,light2.depthValues);
#else
shadow=computeShadowWithESM(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.z,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWPOISSON2)
#if defined(SHADOWCUBE2)
shadow=computeShadowWithPoissonSamplingCube(vPositionW,light2.vLightData.xyz,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.x,light2.depthValues);
#else
shadow=computeShadowWithPoissonSampling(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWPCF2)
#if defined(SHADOWLOWQUALITY2)
shadow=computeShadowWithPCF1(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY2)
shadow=computeShadowWithPCF3(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#else
shadow=computeShadowWithPCF5(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.yz,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS2)
#if defined(SHADOWLOWQUALITY2)
shadow=computeShadowWithPCSS16(vPositionFromLight2,vDepthMetric2,depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY2)
shadow=computeShadowWithPCSS32(vPositionFromLight2,vDepthMetric2,depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w);
#else
shadow=computeShadowWithPCSS64(vPositionFromLight2,vDepthMetric2,depthTexture2,shadowTexture2,light2.shadowsInfo.y,light2.shadowsInfo.z,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#else
#if defined(SHADOWCUBE2)
shadow=computeShadowCube(vPositionW,light2.vLightData.xyz,shadowTexture2,light2.shadowsInfo.x,light2.depthValues);
#else
shadow=computeShadow(vPositionFromLight2,vDepthMetric2,shadowTexture2,light2.shadowsInfo.x,light2.shadowsInfo.w);
#endif
#endif
#ifdef SHADOWONLY
#ifndef SHADOWINUSE
#define SHADOWINUSE
#endif
globalShadow+=shadow;shadowLightCount+=1.0;
#endif
#else
shadow=1.;
#endif
aggShadow+=shadow;numLights+=1.0;
#ifndef SHADOWONLY
#ifdef CUSTOMUSERLIGHTING
diffuseBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow);
#ifdef SPECULARTERM
specularBase+=computeCustomSpecularLighting(info,specularBase,shadow);
#endif
#elif defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED2)
diffuseBase+=lightmapColor.rgb*shadow;
#ifdef SPECULARTERM
#ifndef LIGHTMAPNOSPECULAR2
specularBase+=info.specular*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef CLEARCOAT
#ifndef LIGHTMAPNOSPECULAR2
clearCoatBase+=info.clearCoat.rgb*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef SHEEN
#ifndef LIGHTMAPNOSPECULAR2
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#else
#ifdef SHADOWCSMDEBUG2
diffuseBase+=info.diffuse*shadowDebug2;
#else
diffuseBase+=info.diffuse*shadow;
#endif
#ifdef SS_TRANSLUCENCY
diffuseTransmissionBase+=info.diffuseTransmission*shadow;
#endif
#ifdef SPECULARTERM
specularBase+=info.specular*shadow;
#endif
#ifdef CLEARCOAT
clearCoatBase+=info.clearCoat.rgb*shadow;
#endif
#ifdef SHEEN
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#endif
#endif

#ifdef LIGHT3
#if defined(SHADOWONLY) || defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED3) && defined(LIGHTMAPNOSPECULAR3)
#else
vec4 diffuse3=light3.vLightDiffuse;
#define CUSTOM_LIGHT3_COLOR 
#if defined(PBR) && defined(CLUSTLIGHT3) && defined(CLUSTLIGHT_BATCH) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light3.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(
lightDataTexture3,
tileMaskTexture3,
light3.vLightData,
ivec2(light3.vSliceRanges[sliceIndex]),
viewDirectionW,
normalW,
vPositionW,
surfaceAlbedo,
reflectivityOut
#ifdef IRIDESCENCE
,iridescenceIntensity
#endif
#ifdef SS_TRANSLUCENCY
,subSurfaceOut
#endif
#ifdef SPECULARTERM
,AARoughnessFactors.x
#endif
#ifdef ANISOTROPIC
,anisotropicOut
#endif
#ifdef SHEEN
,sheenOut
#endif
#ifdef CLEARCOAT
,clearcoatOut
#endif
);}
#elif defined(PBR)
#ifdef SPOTLIGHT3
preInfo=computePointAndSpotPreLightingInfo(light3.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(POINTLIGHT3)
preInfo=computePointAndSpotPreLightingInfo(light3.vLightData,viewDirectionW,normalW,vPositionW);
#elif defined(HEMILIGHT3)
preInfo=computeHemisphericPreLightingInfo(light3.vLightData,viewDirectionW,normalW);
#elif defined(DIRLIGHT3)
preInfo=computeDirectionalPreLightingInfo(light3.vLightData,viewDirectionW,normalW);
#elif defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE3)
preInfo=computeAreaPreLightingInfoWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture3,viewDirectionW,normalW,vPositionW,light3.vLightData,light3.vLightWidth.xyz,light3.vLightHeight.xyz,roughness);
#else
preInfo=computeAreaPreLightingInfo(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light3.vLightData,light3.vLightWidth.xyz,light3.vLightHeight.xyz,roughness);
#endif
#endif
preInfo.NdotV=NdotV;
#ifdef SPOTLIGHT3
#ifdef LIGHT_FALLOFF_GLTF3
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light3.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE3
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light3.vLightDirection.xyz,preInfo.L,iesLightTexture3);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_GLTF(light3.vLightDirection.xyz,preInfo.L,light3.vLightFalloff.z,light3.vLightFalloff.w);
#endif
#elif defined(LIGHT_FALLOFF_PHYSICAL3)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#ifdef IESLIGHTTEXTURE3
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light3.vLightDirection.xyz,preInfo.L,iesLightTexture3);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Physical(light3.vLightDirection.xyz,preInfo.L,light3.vLightDirection.w);
#endif
#elif defined(LIGHT_FALLOFF_STANDARD3)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light3.vLightFalloff.x);
#ifdef IESLIGHTTEXTURE3
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light3.vLightDirection.xyz,preInfo.L,iesLightTexture3);
#else
preInfo.attenuation*=computeDirectionalLightFalloff_Standard(light3.vLightDirection.xyz,preInfo.L,light3.vLightDirection.w,light3.vLightData.w);
#endif
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light3.vLightFalloff.x,light3.vLightFalloff.y);
#ifdef IESLIGHTTEXTURE3
preInfo.attenuation*=computeDirectionalLightFalloff_IES(light3.vLightDirection.xyz,preInfo.L,iesLightTexture3);
#else
preInfo.attenuation*=computeDirectionalLightFalloff(light3.vLightDirection.xyz,preInfo.L,light3.vLightDirection.w,light3.vLightData.w,light3.vLightFalloff.z,light3.vLightFalloff.w);
#endif
#endif
#elif defined(POINTLIGHT3)
#ifdef LIGHT_FALLOFF_GLTF3
preInfo.attenuation=computeDistanceLightFalloff_GLTF(preInfo.lightDistanceSquared,light3.vLightFalloff.y);
#elif defined(LIGHT_FALLOFF_PHYSICAL3)
preInfo.attenuation=computeDistanceLightFalloff_Physical(preInfo.lightDistanceSquared);
#elif defined(LIGHT_FALLOFF_STANDARD3)
preInfo.attenuation=computeDistanceLightFalloff_Standard(preInfo.lightOffset,light3.vLightFalloff.x);
#else
preInfo.attenuation=computeDistanceLightFalloff(preInfo.lightOffset,preInfo.lightDistanceSquared,light3.vLightFalloff.x,light3.vLightFalloff.y);
#endif
#else
preInfo.attenuation=1.0;
#endif
#if defined(HEMILIGHT3)
preInfo.roughness=roughness;
#elif defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
preInfo.roughness=roughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(roughness,light3.vLightSpecular.a,preInfo.lightDistance);
#endif
preInfo.diffuseRoughness=diffuseRoughness;preInfo.surfaceAlbedo=surfaceAlbedo;
#ifdef IRIDESCENCE
preInfo.iridescenceIntensity=iridescenceIntensity;
#endif
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission=vec3(0.0);
#endif
#ifdef HEMILIGHT3
info.diffuse=computeHemisphericDiffuseLighting(preInfo,diffuse3.rgb,light3.vLightGround);
#elif defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.diffuse=computeAreaDiffuseLighting(preInfo,diffuse3.rgb);
#elif defined(SS_TRANSLUCENCY)
#ifndef SS_TRANSLUCENCY_LEGACY
info.diffuse=computeDiffuseLighting(preInfo,diffuse3.rgb)*(1.0-subSurfaceOut.translucencyIntensity);info.diffuseTransmission=computeDiffuseTransmittedLighting(preInfo,diffuse3.rgb,subSurfaceOut.transmittance); 
#else
info.diffuse=computeDiffuseTransmittedLighting(preInfo,diffuse3.rgb,subSurfaceOut.transmittance);
#endif
#else
info.diffuse=computeDiffuseLighting(preInfo,diffuse3.rgb);
#endif
#ifdef SPECULARTERM
#if defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
info.specular=computeAreaSpecularLighting(preInfo,light3.vLightSpecular.rgb,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#else
#if (CONDUCTOR_SPECULAR_MODEL==CONDUCTOR_SPECULAR_MODEL_OPENPBR)
{vec3 metalFresnel=reflectivityOut.specularWeight*getF82Specular(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90,reflectivityOut.roughness);vec3 dielectricFresnel=fresnelSchlickGGX(preInfo.VdotH,reflectivityOut.dielectricColorF0,reflectivityOut.colorReflectanceF90);coloredFresnel=mix(dielectricFresnel,metalFresnel,reflectivityOut.metallic);}
#else
coloredFresnel=fresnelSchlickGGX(preInfo.VdotH,clearcoatOut.specularEnvironmentR0,reflectivityOut.colorReflectanceF90);
#endif
#ifndef LEGACY_SPECULAR_ENERGY_CONSERVATION
{float NdotH=dot(normalW,preInfo.H);vec3 fresnel=fresnelSchlickGGX(NdotH,vec3(reflectanceF0),specularEnvironmentR90);info.diffuse*=(vec3(1.0)-fresnel);}
#endif
#ifdef ANISOTROPIC
info.specular=computeAnisotropicSpecularLighting(preInfo,viewDirectionW,normalW,anisotropicOut.anisotropicTangent,anisotropicOut.anisotropicBitangent,anisotropicOut.anisotropy,clearcoatOut.specularEnvironmentR0,specularEnvironmentR90,AARoughnessFactors.x,diffuse3.rgb);
#else
info.specular=computeSpecularLighting(preInfo,normalW,clearcoatOut.specularEnvironmentR0,coloredFresnel,AARoughnessFactors.x,diffuse3.rgb);
#endif
#endif
#endif
#ifndef AREALIGHT3
#ifdef SHEEN
#ifdef SHEEN_LINKWITHALBEDO
preInfo.roughness=sheenOut.sheenIntensity;
#else
#ifdef HEMILIGHT3
preInfo.roughness=sheenOut.sheenRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(sheenOut.sheenRoughness,light3.vLightSpecular.a,preInfo.lightDistance);
#endif
#endif
info.sheen=computeSheenLighting(preInfo,normalW,sheenOut.sheenColor,specularEnvironmentR90,AARoughnessFactors.x,diffuse3.rgb);
#endif
#ifdef CLEARCOAT
#ifdef HEMILIGHT3
preInfo.roughness=clearcoatOut.clearCoatRoughness;
#else
preInfo.roughness=adjustRoughnessFromLightProperties(clearcoatOut.clearCoatRoughness,light3.vLightSpecular.a,preInfo.lightDistance);
#endif
info.clearCoat=computeClearCoatLighting(preInfo,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatAARoughnessFactors.x,clearcoatOut.clearCoatIntensity,diffuse3.rgb);
#ifdef CLEARCOAT_TINT
absorption=computeClearCoatLightingAbsorption(clearcoatOut.clearCoatNdotVRefract,preInfo.L,clearcoatOut.clearCoatNormalW,clearcoatOut.clearCoatColor,clearcoatOut.clearCoatThickness,clearcoatOut.clearCoatIntensity);info.diffuse*=absorption;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=absorption;
#endif
#ifdef SPECULARTERM
info.specular*=absorption;
#endif
#endif
info.diffuse*=info.clearCoat.w;
#ifdef SS_TRANSLUCENCY
info.diffuseTransmission*=info.clearCoat.w;
#endif
#ifdef SPECULARTERM
info.specular*=info.clearCoat.w;
#endif
#ifdef SHEEN
info.sheen*=info.clearCoat.w;
#endif
#endif
#endif
#else
#ifdef SPOTLIGHT3
#ifdef IESLIGHTTEXTURE3
info=computeIESSpotLighting(viewDirectionW,normalW,light3.vLightData,light3.vLightDirection,diffuse3.rgb,light3.vLightSpecular.rgb,diffuse3.a,glossiness,iesLightTexture3);
#else
info=computeSpotLighting(viewDirectionW,normalW,light3.vLightData,light3.vLightDirection,diffuse3.rgb,light3.vLightSpecular.rgb,diffuse3.a,glossiness);
#endif
#elif defined(HEMILIGHT3)
info=computeHemisphericLighting(viewDirectionW,normalW,light3.vLightData,diffuse3.rgb,light3.vLightSpecular.rgb,light3.vLightGround,glossiness);
#elif defined(POINTLIGHT3) || defined(DIRLIGHT3)
info=computeLighting(viewDirectionW,normalW,light3.vLightData,diffuse3.rgb,light3.vLightSpecular.rgb,diffuse3.a,glossiness);
#elif defined(AREALIGHT3) && defined(AREALIGHTUSED) && defined(AREALIGHTSUPPORTED)
#if defined(RECTAREALIGHTEMISSIONTEXTURE3)
info=computeAreaLightingWithTexture(areaLightsLTC1Sampler,areaLightsLTC2Sampler,rectAreaLightEmissionTexture3,viewDirectionW,normalW,vPositionW,light3.vLightData.xyz,light3.vLightWidth.rgb,light3.vLightHeight.rgb,diffuse3.rgb,light3.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#else
info=computeAreaLighting(areaLightsLTC1Sampler,areaLightsLTC2Sampler,viewDirectionW,normalW,vPositionW,light3.vLightData.xyz,light3.vLightWidth.rgb,light3.vLightHeight.rgb,diffuse3.rgb,light3.vLightSpecular.rgb,
#ifdef AREALIGHTNOROUGHTNESS
0.5
#else
vReflectionInfos.y
#endif
#endif
);
#elif defined(CLUSTLIGHT3) && CLUSTLIGHT_BATCH>0
{int sliceIndex=min(getClusteredSliceIndex(light3.vSliceData,vViewDepth),CLUSTLIGHT_SLICES-1);info=computeClusteredLighting(lightDataTexture3,tileMaskTexture3,viewDirectionW,normalW,light3.vLightData,ivec2(light3.vSliceRanges[sliceIndex]),glossiness);}
#endif
#endif
#ifdef PROJECTEDLIGHTTEXTURE3
info.diffuse*=computeProjectionTextureDiffuseLighting(projectionLightTexture3,textureProjectionMatrix3,vPositionW);
#endif
#endif
#ifdef SHADOW3
#ifdef SHADOWCSM3
for (int i=0; i<SHADOWCSMNUM_CASCADES3; i++)
{
#ifdef SHADOWCSM_RIGHTHANDED3
diff3=viewFrustumZ3[i]+vPositionFromCamera3.z;
#else
diff3=viewFrustumZ3[i]-vPositionFromCamera3.z;
#endif
if (diff3>=0.) {index3=i;break;}}
#ifdef SHADOWCSMUSESHADOWMAXZ3
if (index3>=0)
#endif
{
#if defined(SHADOWPCF3)
#if defined(SHADOWLOWQUALITY3)
shadow=computeShadowWithCSMPCF1(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY3)
shadow=computeShadowWithCSMPCF3(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#else
shadow=computeShadowWithCSMPCF5(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS3)
#if defined(SHADOWLOWQUALITY3)
shadow=computeShadowWithCSMPCSS16(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#elif defined(SHADOWMEDIUMQUALITY3)
shadow=computeShadowWithCSMPCSS32(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#else
shadow=computeShadowWithCSMPCSS64(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#endif
#else
shadow=computeShadowCSM(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#ifdef SHADOWCSMDEBUG3
shadowDebug3=vec3(shadow)*vCascadeColorsMultiplier3[index3];
#endif
#ifndef SHADOWCSMNOBLEND3
float frustumLength=frustumLengths3[index3];float diffRatio=clamp(diff3/frustumLength,0.,1.)*cascadeBlendFactor3;if (index3<(SHADOWCSMNUM_CASCADES3-1) && diffRatio<1.)
{index3+=1;float nextShadow=0.;
#if defined(SHADOWPCF3)
#if defined(SHADOWLOWQUALITY3)
nextShadow=computeShadowWithCSMPCF1(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY3)
nextShadow=computeShadowWithCSMPCF3(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#else
nextShadow=computeShadowWithCSMPCF5(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS3)
#if defined(SHADOWLOWQUALITY3)
nextShadow=computeShadowWithCSMPCSS16(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#elif defined(SHADOWMEDIUMQUALITY3)
nextShadow=computeShadowWithCSMPCSS32(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#else
nextShadow=computeShadowWithCSMPCSS64(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w,lightSizeUVCorrection3[index3],depthCorrection3[index3],penumbraDarkness3);
#endif
#else
nextShadow=computeShadowCSM(float(index3),vPositionFromLight3[index3],vDepthMetric3[index3],shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
shadow=mix(nextShadow,shadow,diffRatio);
#ifdef SHADOWCSMDEBUG3
shadowDebug3=mix(vec3(nextShadow)*vCascadeColorsMultiplier3[index3],shadowDebug3,diffRatio);
#endif
}
#endif
}
#elif defined(SHADOWCLOSEESM3)
#if defined(SHADOWCUBE3)
shadow=computeShadowWithCloseESMCube(vPositionW,light3.vLightData.xyz,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.z,light3.depthValues);
#else
shadow=computeShadowWithCloseESM(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.z,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWESM3)
#if defined(SHADOWCUBE3)
shadow=computeShadowWithESMCube(vPositionW,light3.vLightData.xyz,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.z,light3.depthValues);
#else
shadow=computeShadowWithESM(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.z,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWPOISSON3)
#if defined(SHADOWCUBE3)
shadow=computeShadowWithPoissonSamplingCube(vPositionW,light3.vLightData.xyz,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.x,light3.depthValues);
#else
shadow=computeShadowWithPoissonSampling(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWPCF3)
#if defined(SHADOWLOWQUALITY3)
shadow=computeShadowWithPCF1(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY3)
shadow=computeShadowWithPCF3(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#else
shadow=computeShadowWithPCF5(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.yz,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#elif defined(SHADOWPCSS3)
#if defined(SHADOWLOWQUALITY3)
shadow=computeShadowWithPCSS16(vPositionFromLight3,vDepthMetric3,depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w);
#elif defined(SHADOWMEDIUMQUALITY3)
shadow=computeShadowWithPCSS32(vPositionFromLight3,vDepthMetric3,depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w);
#else
shadow=computeShadowWithPCSS64(vPositionFromLight3,vDepthMetric3,depthTexture3,shadowTexture3,light3.shadowsInfo.y,light3.shadowsInfo.z,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#else
#if defined(SHADOWCUBE3)
shadow=computeShadowCube(vPositionW,light3.vLightData.xyz,shadowTexture3,light3.shadowsInfo.x,light3.depthValues);
#else
shadow=computeShadow(vPositionFromLight3,vDepthMetric3,shadowTexture3,light3.shadowsInfo.x,light3.shadowsInfo.w);
#endif
#endif
#ifdef SHADOWONLY
#ifndef SHADOWINUSE
#define SHADOWINUSE
#endif
globalShadow+=shadow;shadowLightCount+=1.0;
#endif
#else
shadow=1.;
#endif
aggShadow+=shadow;numLights+=1.0;
#ifndef SHADOWONLY
#ifdef CUSTOMUSERLIGHTING
diffuseBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow);
#ifdef SPECULARTERM
specularBase+=computeCustomSpecularLighting(info,specularBase,shadow);
#endif
#elif defined(LIGHTMAP) && defined(LIGHTMAPEXCLUDED3)
diffuseBase+=lightmapColor.rgb*shadow;
#ifdef SPECULARTERM
#ifndef LIGHTMAPNOSPECULAR3
specularBase+=info.specular*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef CLEARCOAT
#ifndef LIGHTMAPNOSPECULAR3
clearCoatBase+=info.clearCoat.rgb*shadow*lightmapColor.rgb;
#endif
#endif
#ifdef SHEEN
#ifndef LIGHTMAPNOSPECULAR3
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#else
#ifdef SHADOWCSMDEBUG3
diffuseBase+=info.diffuse*shadowDebug3;
#else
diffuseBase+=info.diffuse*shadow;
#endif
#ifdef SS_TRANSLUCENCY
diffuseTransmissionBase+=info.diffuseTransmission*shadow;
#endif
#ifdef SPECULARTERM
specularBase+=info.specular*shadow;
#endif
#ifdef CLEARCOAT
clearCoatBase+=info.clearCoat.rgb*shadow;
#endif
#ifdef SHEEN
sheenBase+=info.sheen.rgb*shadow;
#endif
#endif
#endif
#endif


aggShadow=aggShadow/numLights;vec4 refractionColor=vec4(0.,0.,0.,1.);
#ifdef REFRACTION
vec3 refractionVector=normalize(refract(-viewDirectionW,normalW,vRefractionInfos.y));
#ifdef REFRACTIONMAP_3D
#ifdef USE_LOCAL_REFRACTIONMAP_CUBIC
refractionVector=parallaxCorrectNormal(vPositionW,refractionVector,vRefractionSize,vRefractionPosition);
#endif
refractionVector.y=refractionVector.y*vRefractionInfos.w;vec4 refractionLookup=texture(refractionCubeSampler,refractionVector);if (dot(refractionVector,viewDirectionW)<1.0) {refractionColor=refractionLookup;}
#else
vec3 vRefractionUVW=vec3(refractionMatrix*(view*vec4(vPositionW+refractionVector*vRefractionInfos.z,1.0)));vec2 refractionCoords=vRefractionUVW.xy/vRefractionUVW.z;refractionCoords.y=1.0-refractionCoords.y;refractionColor=texture(refraction2DSampler,refractionCoords);
#endif
#ifdef RGBDREFRACTION
refractionColor.rgb=fromRGBD(refractionColor);
#endif
#ifdef IS_REFRACTION_LINEAR
refractionColor.rgb=toGammaSpace(refractionColor.rgb);
#endif
refractionColor.rgb*=vRefractionInfos.x;
#endif
vec4 reflectionColor=vec4(0.,0.,0.,1.);
#ifdef REFLECTION
vec3 vReflectionUVW=computeReflectionCoords(vec4(vPositionW,1.0),normalW);
#ifdef REFLECTIONMAP_OPPOSITEZ
vReflectionUVW.z*=-1.0;
#endif
#ifdef REFLECTIONMAP_3D
#ifdef ROUGHNESS
float bias=vReflectionInfos.y;
#ifdef SPECULARTERM
#ifdef SPECULAR
#ifdef GLOSSINESS
bias*=(1.0-specularMapColor.a);
#endif
#endif
#endif
reflectionColor=texture(reflectionCubeSampler,vReflectionUVW,bias);
#else
reflectionColor=texture(reflectionCubeSampler,vReflectionUVW);
#endif
#else
vec2 coords=vReflectionUVW.xy;
#ifdef REFLECTIONMAP_PROJECTION
coords/=vReflectionUVW.z;
#endif
coords.y=1.0-coords.y;reflectionColor=texture(reflection2DSampler,coords);
#endif
#ifdef RGBDREFLECTION
reflectionColor.rgb=fromRGBD(reflectionColor);
#endif
#ifdef IS_REFLECTION_LINEAR
reflectionColor.rgb=toGammaSpace(reflectionColor.rgb);
#endif
reflectionColor.rgb*=vReflectionInfos.x;
#ifdef REFLECTIONFRESNEL
float reflectionFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,reflectionRightColor.a,reflectionLeftColor.a);
#ifdef REFLECTIONFRESNELFROMSPECULAR
#ifdef SPECULARTERM
reflectionColor.rgb*=specularColor.rgb*(1.0-reflectionFresnelTerm)+reflectionFresnelTerm*reflectionRightColor.rgb;
#else
reflectionColor.rgb*=reflectionLeftColor.rgb*(1.0-reflectionFresnelTerm)+reflectionFresnelTerm*reflectionRightColor.rgb;
#endif
#else
reflectionColor.rgb*=reflectionLeftColor.rgb*(1.0-reflectionFresnelTerm)+reflectionFresnelTerm*reflectionRightColor.rgb;
#endif
#endif
#endif
#ifdef REFRACTIONFRESNEL
float refractionFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,refractionRightColor.a,refractionLeftColor.a);refractionColor.rgb*=refractionLeftColor.rgb*(1.0-refractionFresnelTerm)+refractionFresnelTerm*refractionRightColor.rgb;
#endif
#ifndef DEPTHPREPASS
#ifdef OPACITY
vec4 opacityMap=TEXRD(opacitySampler,vOpacityUV+uvOffset);
#ifdef OPACITYRGB
opacityMap.rgb=opacityMap.rgb*vec3(0.3,0.59,0.11);alpha*=(opacityMap.x+opacityMap.y+opacityMap.z)* vOpacityInfos.y;
#else
alpha*=opacityMap.a*vOpacityInfos.y;
#endif
#endif
#if defined(VERTEXALPHA) || defined(INSTANCESCOLOR) && defined(INSTANCES)
alpha*=vColor.a;
#endif
#ifdef OPACITYFRESNEL
float opacityFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,opacityParts.z,opacityParts.w);alpha+=opacityParts.x*(1.0-opacityFresnelTerm)+opacityFresnelTerm*opacityParts.y;
#endif
#ifdef ALPHATEST
#ifdef ALPHATEST_AFTERALLALPHACOMPUTATIONS
if (alpha<alphaCutOff)
discard;
#endif
#ifndef ALPHABLEND
alpha=1.0;
#endif
#endif

#endif
vec3 emissiveColor=vEmissiveColor;
#ifdef EMISSIVE
emissiveColor+=TEXRD(emissiveSampler,vEmissiveUV+uvOffset).rgb*vEmissiveInfos.y;
#endif
#ifdef EMISSIVEFRESNEL
float emissiveFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,emissiveRightColor.a,emissiveLeftColor.a);emissiveColor*=emissiveLeftColor.rgb*(1.0-emissiveFresnelTerm)+emissiveFresnelTerm*emissiveRightColor.rgb;
#endif
#ifdef DIFFUSEFRESNEL
float diffuseFresnelTerm=computeFresnelTerm(viewDirectionW,normalW,diffuseRightColor.a,diffuseLeftColor.a);diffuseBase*=diffuseLeftColor.rgb*(1.0-diffuseFresnelTerm)+diffuseFresnelTerm*diffuseRightColor.rgb;
#endif
#ifdef EMISSIVEASILLUMINATION
vec3 finalDiffuse=clamp(diffuseBase*diffuseColor+vAmbientColor,0.0,1.0)*baseColor.rgb;
#else
#ifdef LINKEMISSIVEWITHDIFFUSE
vec3 finalDiffuse=clamp((diffuseBase+emissiveColor)*diffuseColor+vAmbientColor,0.0,1.0)*baseColor.rgb;
#else
vec3 finalDiffuse=clamp(diffuseBase*diffuseColor+emissiveColor+vAmbientColor,0.0,1.0)*baseColor.rgb;
#endif
#endif
#ifdef SPECULARTERM
vec3 finalSpecular=specularBase*specularColor;
#ifdef SPECULAROVERALPHA
alpha=clamp(alpha+dot(finalSpecular,vec3(0.3,0.59,0.11)),0.,1.);
#endif
#else
vec3 finalSpecular=vec3(0.0);
#endif
#ifdef REFLECTIONOVERALPHA
alpha=clamp(alpha+dot(reflectionColor.rgb,vec3(0.3,0.59,0.11)),0.,1.);
#endif
#ifdef EMISSIVEASILLUMINATION
vec4 color=vec4(clamp(finalDiffuse*baseAmbientColor+finalSpecular+reflectionColor.rgb+emissiveColor+refractionColor.rgb,0.0,1.0),alpha);
#else
vec4 color=vec4(finalDiffuse*baseAmbientColor+finalSpecular+reflectionColor.rgb+refractionColor.rgb,alpha);
#endif
#ifdef LIGHTMAP
#ifndef LIGHTMAPEXCLUDED
#ifdef USELIGHTMAPASSHADOWMAP
color.rgb*=lightmapColor.rgb;
#else
color.rgb+=lightmapColor.rgb;
#endif
#endif
#endif
#define CUSTOM_FRAGMENT_BEFORE_FOG
color.rgb=max(color.rgb,0.);
#ifdef LOGARITHMICDEPTH
gl_FragDepth=log2(vFragmentDepth)*logarithmicDepthConstant*0.5;
#endif

#ifdef FOG
float fog=CalcFogFactor();
#ifdef PBR
fog=toLinearSpace(fog);
#endif
color.rgb=mix(vFogColor,color.rgb,fog);
#endif

#ifdef IMAGEPROCESSINGPOSTPROCESS
color.rgb=toLinearSpace(color.rgb);
#else
#ifdef IMAGEPROCESSING
color.rgb=toLinearSpace(color.rgb);color=applyImageProcessing(color);
#endif
#endif
color.a*=visibility;
#ifdef PREMULTIPLYALPHA
color.rgb*=color.a;
#endif
#define CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR
#ifdef PREPASS
#if SCENE_MRT_COUNT>0
#ifdef ALPHATEST
float writeGeometryInfo=1.0;
#else
float writeGeometryInfo=color.a>0.4 ? 1.0 : 0.0;
#endif
#ifdef PREPASS_COLOR
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_COLOR_INDEX,color); 
#endif
#ifdef PREPASS_POSITION
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_POSITION_INDEX,vec4(vPositionW,writeGeometryInfo));
#endif
#ifdef PREPASS_OBJECT_ID
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_OBJECT_ID_INDEX,encodeObjectId(objectId)*writeGeometryInfo);
#endif
#ifdef PREPASS_MESH_BLEND_TAG
meshBlendTagOutput=writeGeometryInfo>0.0 ? uvec4(uint(meshBlendTag),0u,0u,0u) : uvec4(0u);
#endif
#ifdef PREPASS_LOCAL_POSITION
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_LOCAL_POSITION_INDEX,vec4(vPosition,writeGeometryInfo));
#endif
#if defined(PREPASS_VELOCITY)
vec2 a=(vCurrentPosition.xy/vCurrentPosition.w)*0.5+0.5;vec2 b=(vPreviousPosition.xy/vPreviousPosition.w)*0.5+0.5;vec2 velocity=abs(a-b);velocity=vec2(pow(velocity.x,1.0/3.0),pow(velocity.y,1.0/3.0))*sign(a-b)*0.5+0.5;WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_VELOCITY_INDEX,vec4(velocity,0.0,writeGeometryInfo));
#elif defined(PREPASS_VELOCITY_LINEAR)
vec2 velocity=vec2(0.5)*((vPreviousPosition.xy/vPreviousPosition.w)-(vCurrentPosition.xy/vCurrentPosition.w));WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_VELOCITY_LINEAR_INDEX,vec4(velocity,0.0,writeGeometryInfo));
#endif
#ifdef PREPASS_IRRADIANCE
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_IRRADIANCE_INDEX,vec4(0.0,0.0,0.0,writeGeometryInfo)); 
#endif
#ifdef PREPASS_DEPTH
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_DEPTH_INDEX,vec4(vViewPos.z,0.0,0.0,writeGeometryInfo)); 
#endif
#ifdef PREPASS_SCREENSPACE_DEPTH
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_SCREENSPACE_DEPTH_INDEX,vec4(gl_FragCoord.z,0.0,0.0,writeGeometryInfo));
#endif
#ifdef PREPASS_NORMALIZED_VIEW_DEPTH
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_NORMALIZED_VIEW_DEPTH_INDEX,vec4(vNormViewDepth,0.0,0.0,writeGeometryInfo));
#endif
#ifdef PREPASS_NORMAL
#ifdef PREPASS_NORMAL_WORLDSPACE
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_NORMAL_INDEX,vec4(normalW,writeGeometryInfo));
#else
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_NORMAL_INDEX,vec4(normalize((view*vec4(normalW,0.0)).rgb),writeGeometryInfo));
#endif
#endif
#ifdef PREPASS_WORLD_NORMAL
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_WORLD_NORMAL_INDEX,vec4(normalW*0.5+0.5,writeGeometryInfo));
#endif
#ifdef PREPASS_ALBEDO
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_ALBEDO_INDEX,vec4(baseColor.rgb,writeGeometryInfo));
#endif
#ifdef PREPASS_ALBEDO_SQRT
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_ALBEDO_SQRT_INDEX,vec4(sqrt(baseColor.rgb),writeGeometryInfo));
#endif
#ifdef PREPASS_REFLECTIVITY
#if defined(SPECULAR)
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_REFLECTIVITY_INDEX,vec4(toLinearSpace(specularMapColor))*writeGeometryInfo); 
#else
WRITE_GEOMETRY_FRAGMENT_OUTPUT(PREPASS_REFLECTIVITY_INDEX,vec4(toLinearSpace(specularColor),1.0)*writeGeometryInfo);
#endif
#endif
#endif
#endif
#if !defined(PREPASS) || defined(WEBGL2)
glFragColor=color;
#endif
#ifdef ORDER_INDEPENDENT_TRANSPARENCY
float fragDepth=gl_FragCoord.z; 
#ifdef ORDER_INDEPENDENT_TRANSPARENCY_16BITS
uint halfFloat=packHalf2x16(vec2(fragDepth));vec2 full=unpackHalf2x16(halfFloat);fragDepth=full.x;
#endif
ivec2 fragCoord=ivec2(gl_FragCoord.xy);vec2 lastDepth=texelFetch(oitDepthSampler,fragCoord,0).rg;vec4 lastFrontColor=texelFetch(oitFrontColorSampler,fragCoord,0);depth.rg=vec2(-MAX_DEPTH);frontColor=lastFrontColor;backColor=vec4(0.0);
#ifdef USE_REVERSE_DEPTHBUFFER
float furthestDepth=-lastDepth.x;float nearestDepth=lastDepth.y;
#else
float nearestDepth=-lastDepth.x;float furthestDepth=lastDepth.y;
#endif
float alphaMultiplier=1.0-lastFrontColor.a;
#ifdef USE_REVERSE_DEPTHBUFFER
if (fragDepth>nearestDepth || fragDepth<furthestDepth) {
#else
if (fragDepth<nearestDepth || fragDepth>furthestDepth) {
#endif
return;}
#ifdef USE_REVERSE_DEPTHBUFFER
if (fragDepth<nearestDepth && fragDepth>furthestDepth) {
#else
if (fragDepth>nearestDepth && fragDepth<furthestDepth) {
#endif
depth.rg=vec2(-fragDepth,fragDepth);return;}
#endif

#ifdef ORDER_INDEPENDENT_TRANSPARENCY
if (fragDepth==nearestDepth) {frontColor.rgb+=color.rgb*color.a*alphaMultiplier;frontColor.a=1.0-alphaMultiplier*(1.0-color.a);} else {backColor+=color;}
#endif
#define CUSTOM_FRAGMENT_MAIN_END
}
//@ shadowMap.vert
in vec3 position;
#ifdef NORMAL
in vec3 normal;
#endif
#if NUM_BONE_INFLUENCERS>0
in vec4 matricesIndices;in vec4 matricesWeights;
#if NUM_BONE_INFLUENCERS>4
in vec4 matricesIndicesExtra;in vec4 matricesWeightsExtra;
#endif
#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#ifdef BONETEXTURE
uniform highp sampler2D boneSampler;uniform vec2 boneTextureInfo;
#else
uniform mat4 mBones[BonesPerMesh];
#endif
#ifdef BONES_VELOCITY_ENABLED
uniform mat4 mPreviousBones[BonesPerMesh];
#endif
#ifdef BONETEXTURE
#define inline
mat4 readMatrixFromRawSampler(sampler2D smp,float index)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4; 
int textureWidth=int(boneTextureInfo.x);int y=int(offset)/textureWidth;int x=int(offset) % textureWidth;vec4 m0=texelFetch(smp,ivec2(x+0,y),0);vec4 m1=texelFetch(smp,ivec2(x+1,y),0);vec4 m2=texelFetch(smp,ivec2(x+2,y),0);vec4 m3=texelFetch(smp,ivec2(x+3,y),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float y=floor(offset/boneTextureInfo.x);float x=offset-y*boneTextureInfo.x;float dy=1.0/boneTextureInfo.y;float dx=1.0/boneTextureInfo.x;vec4 m0=texture(smp,vec2(dx*(x+0.5),dy*(y+0.5)));vec4 m1=texture(smp,vec2(dx*(x+1.5),dy*(y+0.5)));vec4 m2=texture(smp,vec2(dx*(x+2.5),dy*(y+0.5)));vec4 m3=texture(smp,vec2(dx*(x+3.5),dy*(y+0.5))); 
return mat4(m0,m1,m2,m3);
#endif
}
#endif
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform float bakedVertexAnimationTime;
#if !defined(WEBGL2) && !defined(WEBGPU)
uniform vec2 bakedVertexAnimationTextureSizeInverted;
#endif
uniform vec4 bakedVertexAnimationSettings;uniform sampler2D bakedVertexAnimationTexture;
#ifdef INSTANCES
in vec4 bakedVertexAnimationSettingsInstanced;
#endif
#define inline
mat4 readMatrixFromRawSamplerVAT(sampler2D smp,float index,float frame)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4;int frameUV=int(frame);vec4 m0=texelFetch(smp,ivec2(offset+0,frameUV),0);vec4 m1=texelFetch(smp,ivec2(offset+1,frameUV),0);vec4 m2=texelFetch(smp,ivec2(offset+2,frameUV),0);vec4 m3=texelFetch(smp,ivec2(offset+3,frameUV),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float frameUV=(frame+0.5)*bakedVertexAnimationTextureSizeInverted.y;float dx=bakedVertexAnimationTextureSizeInverted.x;vec4 m0=texture(smp,vec2(dx*(offset+0.5),frameUV));vec4 m1=texture(smp,vec2(dx*(offset+1.5),frameUV));vec4 m2=texture(smp,vec2(dx*(offset+2.5),frameUV));vec4 m3=texture(smp,vec2(dx*(offset+3.5),frameUV));return mat4(m0,m1,m2,m3);
#endif
}
#endif

#ifdef MORPHTARGETS
uniform float morphTargetInfluences[NUM_MORPH_INFLUENCERS];
#ifdef MORPHTARGETS_TEXTURE 
uniform float morphTargetTextureIndices[NUM_MORPH_INFLUENCERS];uniform vec3 morphTargetTextureInfo;uniform highp sampler2DArray morphTargets;vec3 readVector3FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0).xyz;
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV).xyz;
#endif
}
vec4 readVector4FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0);
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV);
#endif
}
#endif
#endif


#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#endif
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

layout(std140,column_major) uniform;
layout(std140,column_major) uniform;uniform Scene {mat4 viewProjection;
#ifdef MULTIVIEW
mat4 viewProjectionR;
#endif 
mat4 view;mat4 projection;vec4 vEyePosition;mat4 inverseProjection;};

#ifdef WEBGL2
uniform mat4 world;uniform float visibility;
#else
layout(std140,column_major) uniform;uniform Mesh
{mat4 world;float visibility;};
#endif
#define WORLD_UBO


#ifdef ALPHATEXTURE
out vec2 vUV;uniform mat4 diffuseMatrix;
#ifdef UV1
in vec2 uv;
#endif
#ifdef UV2
in vec2 uv2;
#endif
#endif
#if SM_NORMALBIAS==1
uniform vec3 lightDataSM;
#endif
uniform vec3 biasAndScaleSM;uniform vec2 depthValuesSM;out float vDepthMetricSM;
#if SM_USEDISTANCE==1
out vec3 vPositionWSM;
#endif
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
out float zSM;
#endif

#ifdef CLIPPLANE
uniform vec4 vClipPlane;out float fClipDistance;
#endif
#ifdef CLIPPLANE2
uniform vec4 vClipPlane2;out float fClipDistance2;
#endif
#ifdef CLIPPLANE3
uniform vec4 vClipPlane3;out float fClipDistance3;
#endif
#ifdef CLIPPLANE4
uniform vec4 vClipPlane4;out float fClipDistance4;
#endif
#ifdef CLIPPLANE5
uniform vec4 vClipPlane5;out float fClipDistance5;
#endif
#ifdef CLIPPLANE6
uniform vec4 vClipPlane6;out float fClipDistance6;
#endif

#define CUSTOM_VERTEX_DEFINITIONS
void main(void)
{vec3 positionUpdated=position;
#ifdef UV1
vec2 uvUpdated=uv;
#endif
#ifdef UV2
vec2 uv2Updated=uv2;
#endif
#ifdef NORMAL
vec3 normalUpdated=normal;
#endif
#ifdef MORPHTARGETS
#ifdef MORPHTARGETS_TEXTURE
float vertexID;
#endif
#endif


#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#if NUM_BONE_INFLUENCERS>0
mat4 influence;
#ifdef BONETEXTURE
influence=readMatrixFromRawSampler(boneSampler,matricesIndices[0])*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[1])*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[2])*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[3])*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[0])*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[1])*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[2])*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[3])*matricesWeightsExtra[3];
#endif
#else
influence=mBones[int(matricesIndices[0])]*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=mBones[int(matricesIndices[1])]*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=mBones[int(matricesIndices[2])]*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=mBones[int(matricesIndices[3])]*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=mBones[int(matricesIndicesExtra[0])]*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=mBones[int(matricesIndicesExtra[1])]*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=mBones[int(matricesIndicesExtra[2])]*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=mBones[int(matricesIndicesExtra[3])]*matricesWeightsExtra[3];
#endif
#endif
finalWorld=finalWorld*influence;
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
#define BVASNAME bakedVertexAnimationSettingsInstanced
#else
#define BVASNAME bakedVertexAnimationSettings
#endif
float VATStartFrame=BVASNAME.x;float VATEndFrame=BVASNAME.y;float VATOffsetFrame=BVASNAME.z;float VATSpeed=BVASNAME.w;float totalFrames=VATEndFrame-VATStartFrame+1.0;float time=bakedVertexAnimationTime*VATSpeed/totalFrames;float frameCorrection=time<1.0 ? 0.0 : 1.0;float numOfFrames=totalFrames-frameCorrection;float VATFrameNum=fract(time)*numOfFrames;VATFrameNum=mod(VATFrameNum+VATOffsetFrame,numOfFrames);VATFrameNum=floor(VATFrameNum);VATFrameNum+=VATStartFrame+frameCorrection;mat4 VATInfluence;VATInfluence=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[0],VATFrameNum)*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[1],VATFrameNum)*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[2],VATFrameNum)*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[3],VATFrameNum)*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[0],VATFrameNum)*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[1],VATFrameNum)*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[2],VATFrameNum)*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[3],VATFrameNum)*matricesWeightsExtra[3];
#endif
finalWorld=finalWorld*VATInfluence;}
#endif

vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);
#ifdef NORMAL
mat3 normWorldSM=mat3(finalWorld);
#if defined(INSTANCES) && defined(THIN_INSTANCES)
vec3 vNormalW=normalUpdated/vec3(dot(normWorldSM[0],normWorldSM[0]),dot(normWorldSM[1],normWorldSM[1]),dot(normWorldSM[2],normWorldSM[2]));vNormalW=normalize(normWorldSM*vNormalW);
#else
#ifdef NONUNIFORMSCALING
normWorldSM=transposeMat3(inverseMat3(normWorldSM));
#endif
vec3 vNormalW=normalize(normWorldSM*normalUpdated);
#endif
#endif
#if SM_NORMALBIAS==1
#if SM_DIRECTIONINLIGHTDATA==1
vec3 worldLightDirSM=normalize(-lightDataSM.xyz);
#else
vec3 directionToLightSM=lightDataSM.xyz-worldPos.xyz;vec3 worldLightDirSM=normalize(directionToLightSM);
#endif
float ndlSM=dot(vNormalW,worldLightDirSM);float sinNLSM=sqrt(1.0-ndlSM*ndlSM);float normalBiasSM=biasAndScaleSM.y*sinNLSM;
#ifdef SM_NORMALBIAS_TWOSIDED
normalBiasSM*=sign(ndlSM);
#endif
worldPos.xyz-=vNormalW*normalBiasSM;
#endif

gl_Position=viewProjection*worldPos;
#if SM_USEDISTANCE==1
vPositionWSM=worldPos.xyz;
#endif
#if SM_DEPTHTEXTURE==1
#ifdef IS_NDC_HALF_ZRANGE
#define BIASFACTOR 0.5
#else
#define BIASFACTOR 1.0
#endif
#ifdef USE_REVERSE_DEPTHBUFFER
gl_Position.z-=biasAndScaleSM.x*gl_Position.w*BIASFACTOR;
#else
gl_Position.z+=biasAndScaleSM.x*gl_Position.w*BIASFACTOR;
#endif
#endif
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
zSM=gl_Position.z;gl_Position.z=0.0;
#elif SM_DEPTHCLAMP==2
gl_Position.z+=2.0*biasAndScaleSM.x*gl_Position.w; // the card clamps what is left
#elif SM_USEDISTANCE==0
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetricSM=(-gl_Position.z+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
vDepthMetricSM=(gl_Position.z+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#endif

#ifdef ALPHATEXTURE
#ifdef UV1
vUV=vec2(diffuseMatrix*vec4(uvUpdated,1.0,0.0));
#endif
#ifdef UV2
vUV=vec2(diffuseMatrix*vec4(uv2Updated,1.0,0.0));
#endif
#endif
#ifdef CLIPPLANE
fClipDistance=dot(worldPos,vClipPlane);
#endif
#ifdef CLIPPLANE2
fClipDistance2=dot(worldPos,vClipPlane2);
#endif
#ifdef CLIPPLANE3
fClipDistance3=dot(worldPos,vClipPlane3);
#endif
#ifdef CLIPPLANE4
fClipDistance4=dot(worldPos,vClipPlane4);
#endif
#ifdef CLIPPLANE5
fClipDistance5=dot(worldPos,vClipPlane5);
#endif
#ifdef CLIPPLANE6
fClipDistance6=dot(worldPos,vClipPlane6);
#endif

}
//@ shadowMap.frag
#if SM_FLOAT==0
vec4 pack(float depth)
{const vec4 bit_shift=vec4(255.0*255.0*255.0,255.0*255.0,255.0,1.0);const vec4 bit_mask=vec4(0.0,1.0/255.0,1.0/255.0,1.0/255.0);vec4 res=fract(depth*bit_shift);res-=res.xxyz*bit_mask;return res;}
float unpack(vec4 color)
{const vec4 bit_shift=vec4(1.0/(255.0*255.0*255.0),1.0/(255.0*255.0),1.0/255.0,1.0);return dot(color,bit_shift);}
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
float bayerDither2(vec2 _P) {return mod(2.0*_P.y+_P.x+1.0,4.0);}
float bayerDither4(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5*mod(_P,4.0)); 
return 4.0*bayerDither2(P1)+bayerDither2(P2);}
float bayerDither8(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5 *mod(_P,4.0)); 
vec2 P4=floor(0.25*mod(_P,8.0)); 
return 4.0*(4.0*bayerDither2(P1)+bayerDither2(P2))+bayerDither2(P4);}

uniform vec2 softTransparentShadowSM;
#endif
in float vDepthMetricSM;
#if SM_USEDISTANCE==1
uniform vec3 lightDataSM;in vec3 vPositionWSM;
#endif
uniform vec3 biasAndScaleSM;uniform vec2 depthValuesSM;
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
in float zSM;
#endif

#ifdef ALPHATEXTURE
in vec2 vUV;uniform sampler2D diffuseSampler;
#endif
#ifdef ALPHATESTFACTOR
uniform float alphaTestFactor;
#endif
#ifdef CLIPPLANE
in float fClipDistance;
#endif
#ifdef CLIPPLANE2
in float fClipDistance2;
#endif
#ifdef CLIPPLANE3
in float fClipDistance3;
#endif
#ifdef CLIPPLANE4
in float fClipDistance4;
#endif
#ifdef CLIPPLANE5
in float fClipDistance5;
#endif
#ifdef CLIPPLANE6
in float fClipDistance6;
#endif

#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void)
{
#if defined(CLIPPLANE) || defined(CLIPPLANE2) || defined(CLIPPLANE3) || defined(CLIPPLANE4) || defined(CLIPPLANE5) || defined(CLIPPLANE6)
if (false) {}
#endif
#ifdef CLIPPLANE
else if (fClipDistance>0.0)
{discard;}
#endif
#ifdef CLIPPLANE2
else if (fClipDistance2>0.0)
{discard;}
#endif
#ifdef CLIPPLANE3
else if (fClipDistance3>0.0)
{discard;}
#endif
#ifdef CLIPPLANE4
else if (fClipDistance4>0.0)
{discard;}
#endif
#ifdef CLIPPLANE5
else if (fClipDistance5>0.0)
{discard;}
#endif
#ifdef CLIPPLANE6
else if (fClipDistance6>0.0)
{discard;}
#endif

#ifdef ALPHATEXTURE
vec4 opacityMap=texture(diffuseSampler,vUV);
#ifdef ALPHAFROMRED
float alphaFromAlphaTexture=opacityMap.r;
#else
float alphaFromAlphaTexture=opacityMap.a;
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
if (softTransparentShadowSM.y==1.0) {opacityMap.rgb=opacityMap.rgb*vec3(0.3,0.59,0.11);alphaFromAlphaTexture=opacityMap.x+opacityMap.y+opacityMap.z;}
#endif
#ifdef ALPHATESTVALUE
#ifdef ALPHATESTFACTOR
if (alphaFromAlphaTexture*alphaTestFactor<ALPHATESTVALUE)
discard;
#else
if (alphaFromAlphaTexture<ALPHATESTVALUE)
discard;
#endif
#endif
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
#ifdef ALPHATEXTURE
if ((bayerDither8(floor(mod(gl_FragCoord.xy,8.0))))/64.0>=softTransparentShadowSM.x*alphaFromAlphaTexture) discard;
#else
if ((bayerDither8(floor(mod(gl_FragCoord.xy,8.0))))/64.0>=softTransparentShadowSM.x) discard;
#endif
#endif
float depthSM=vDepthMetricSM;
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
#if SM_USEDISTANCE==1
depthSM=(length(vPositionWSM-lightDataSM)+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
#ifdef USE_REVERSE_DEPTHBUFFER
depthSM=(-zSM+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
depthSM=(zSM+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#endif
depthSM=clamp(depthSM,0.0,1.0);
#ifdef USE_REVERSE_DEPTHBUFFER
gl_FragDepth=clamp(1.0-depthSM,0.0,1.0);
#else
gl_FragDepth=clamp(depthSM,0.0,1.0); 
#endif
#elif SM_USEDISTANCE==1
depthSM=(length(vPositionWSM-lightDataSM)+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#if SM_ESM==1
depthSM=clamp(exp(-min(87.,biasAndScaleSM.z*depthSM)),0.,1.);
#endif
#if SM_FLOAT==2
// the depth the card keeps by itself is all that is needed
#elif SM_FLOAT==1
glFragColor=vec4(depthSM,1.0,1.0,1.0);
#else
glFragColor=pack(depthSM);
#endif
return;
}
//@ postprocess.vert
in vec2 position;uniform vec2 scale;out vec2 vUV;const vec2 madd=vec2(0.5,0.5);
#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
vUV=(position*madd+madd)*scale;gl_Position=vec4(position,0.0,1.0);
#define CUSTOM_VERTEX_MAIN_END
}
//@ pass.frag
in vec2 vUV;uniform sampler2D textureSampler;
#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void) 
{glFragColor=texture(textureSampler,vUV);}
//@ extractHighlights.frag
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

in vec2 vUV;uniform sampler2D textureSampler;uniform float threshold;uniform float exposure;
#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void) 
{glFragColor=texture(textureSampler,vUV);float luma=dot(LuminanceEncodeApprox,glFragColor.rgb*exposure);glFragColor.rgb=step(threshold,luma)*glFragColor.rgb;}
//@ kernelBlur.vert
in vec2 position;uniform vec2 delta;out vec2 sampleCenter;
#include<kernelBlurVaryingDeclaration>[0..varyingCount]
const vec2 madd=vec2(0.5,0.5);
#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
sampleCenter=(position*madd+madd);
#include<kernelBlurVertex>[0..varyingCount]
gl_Position=vec4(position,0.0,1.0);
#define CUSTOM_VERTEX_MAIN_END
}
//@ kernelBlur.frag
uniform sampler2D textureSampler;uniform vec2 delta;in vec2 sampleCenter;
#ifdef DOF
uniform sampler2D circleOfConfusionSampler;float sampleCoC(in vec2 offset) {float coc=texture(circleOfConfusionSampler,offset).r;return coc; }
#endif
#include<kernelBlurVaryingDeclaration>[0..varyingCount]
#ifdef PACKEDFLOAT
vec4 pack(float depth)
{const vec4 bit_shift=vec4(255.0*255.0*255.0,255.0*255.0,255.0,1.0);const vec4 bit_mask=vec4(0.0,1.0/255.0,1.0/255.0,1.0/255.0);vec4 res=fract(depth*bit_shift);res-=res.xxyz*bit_mask;return res;}
float unpack(vec4 color)
{const vec4 bit_shift=vec4(1.0/(255.0*255.0*255.0),1.0/(255.0*255.0),1.0/255.0,1.0);return dot(color,bit_shift);}
#endif
#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void)
{float computedWeight=0.0;
#ifdef PACKEDFLOAT
float blend=0.;
#else
vec4 blend=vec4(0.);
#endif
#ifdef DOF
float sumOfWeights=CENTER_WEIGHT; 
float factor=0.0;
#ifdef PACKEDFLOAT
blend+=unpack(texture(textureSampler,sampleCenter))*CENTER_WEIGHT;
#else
blend+=texture(textureSampler,sampleCenter)*CENTER_WEIGHT;
#endif
#endif
#include<kernelBlurFragment>[0..varyingCount]
#include<kernelBlurFragment2>[0..depCount]
#ifdef PACKEDFLOAT
glFragColor=pack(blend);
#else
glFragColor=blend;
#endif
#ifdef DOF
glFragColor/=sumOfWeights;
#endif
}
//@ imageProcessing.frag
#ifdef GLOWS
uniform sampler2D bloomBlur;uniform float bloomWeight;
#endif
in vec2 vUV;uniform sampler2D textureSampler;
#ifdef EXPOSURE
uniform float exposureLinear;
#endif
#ifdef CONTRAST
uniform float contrast;
#endif
#ifdef WHITEBALANCE
uniform mat3 whiteBalanceMatrix;
#endif
#if defined(VIGNETTE) || defined(DITHER)
uniform vec2 vInverseScreenSize;
#endif
#ifdef VIGNETTE
uniform vec4 vignetteSettings1;uniform vec4 vignetteSettings2;
#endif
#ifdef COLORCURVES
uniform vec4 vCameraColorCurveNegative;uniform vec4 vCameraColorCurveNeutral;uniform vec4 vCameraColorCurvePositive;
#endif
#ifdef COLORGRADING
#ifdef COLORGRADING3D
uniform highp sampler3D txColorTransform;
#else
uniform sampler2D txColorTransform;
#endif
uniform vec4 colorTransformSettings;
#endif
#ifdef DITHER
uniform float ditherIntensity;
#endif

const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

#if defined(COLORGRADING) && !defined(COLORGRADING3D)
/** 
* Polyfill for SAMPLE_TEXTURE_3D,which is unsupported in WebGL.
* sampler3dSetting.x=textureOffset (0.5/textureSize).
* sampler3dSetting.y=textureSize.
*/
#define inline
vec3 sampleTexture3D(sampler2D colorTransform,vec3 color,vec2 sampler3dSetting)
{float sliceSize=2.0*sampler3dSetting.x; 
#ifdef SAMPLER3DGREENDEPTH
float sliceContinuous=(color.g-sampler3dSetting.x)*sampler3dSetting.y;
#else
float sliceContinuous=(color.b-sampler3dSetting.x)*sampler3dSetting.y;
#endif
float sliceInteger=floor(sliceContinuous);float sliceFraction=sliceContinuous-sliceInteger;
#ifdef SAMPLER3DGREENDEPTH
vec2 sliceUV=color.rb;
#else
vec2 sliceUV=color.rg;
#endif
sliceUV.x*=sliceSize;sliceUV.x+=sliceInteger*sliceSize;sliceUV=saturate(sliceUV);vec4 slice0Color=texture(colorTransform,sliceUV);sliceUV.x+=sliceSize;sliceUV=saturate(sliceUV);vec4 slice1Color=texture(colorTransform,sliceUV);vec3 result=mix(slice0Color.rgb,slice1Color.rgb,sliceFraction);
#ifdef SAMPLER3DBGRMAP
color.rgb=result.rgb;
#else
color.rgb=result.bgr;
#endif
return color;}
#endif
#if TONEMAPPING==3
const float PBRNeutralStartCompression=0.8-0.04;const float PBRNeutralDesaturation=0.15;vec3 PBRNeutralToneMapping( vec3 color ) {float x=min(color.r,min(color.g,color.b));float offset=x<0.08 ? x-6.25*x*x : 0.04;float peak=max(color.r,max(color.g,color.b));if (peak<PBRNeutralStartCompression) return color;float d=1.-PBRNeutralStartCompression;float newPeak=1.-d*d/(peak+d-PBRNeutralStartCompression);color*=newPeak/peak;float g=1.-1./(PBRNeutralDesaturation*(peak-newPeak)+1.);return mix(color,newPeak*vec3(1,1,1),g);}
#endif
#if TONEMAPPING==2
const mat3 ACESInputMat=mat3(
vec3(0.59719,0.07600,0.02840),
vec3(0.35458,0.90834,0.13383),
vec3(0.04823,0.01566,0.83777)
);const mat3 ACESOutputMat=mat3(
vec3( 1.60475,-0.10208,-0.00327),
vec3(-0.53108, 1.10813,-0.07276),
vec3(-0.07367,-0.00605, 1.07602)
);vec3 RRTAndODTFit(vec3 v)
{vec3 a=v*(v+0.0245786)-0.000090537;vec3 b=v*(0.983729*v+0.4329510)+0.238081;return a/b;}
vec3 ACESFitted(vec3 color)
{color=ACESInputMat*color;color=RRTAndODTFit(color);color=ACESOutputMat*color;color=saturate(color);return color;}
#endif
#if TONEMAPPING==4
// Gran Turismo 7: everything is worked out in tones.blood, which has the same numbers. Red along a row, green down, blue from square to square
uniform sampler2D toneTable;
vec3 GT7ToneMapping(vec3 color) {
	const float SIDE = 48.0, BRIGHTEST = 8.0, FINE = 100.0;
	vec3 at = log2(1.0 + FINE * clamp(color, 0.0, BRIGHTEST)) / log2(1.0 + FINE * BRIGHTEST) * (SIDE - 1.0);
	float square_ = min(floor(at.b), SIDE - 2.0);
	vec2 near = vec2((square_ * SIDE + at.r + 0.5) / (SIDE * SIDE), (at.g + 0.5) / SIDE);
	return max(mix(textureLod(toneTable, near, 0.0).rgb, textureLod(toneTable, near + vec2(1.0 / SIDE, 0.0), 0.0).rgb, at.b - square_), 0.0);
}
#endif
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_DEFINITIONS
vec4 applyImageProcessing(vec4 result) {
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_UPDATERESULT_ATSTART
#ifdef WHITEBALANCE
result.rgb=whiteBalanceMatrix*result.rgb;result.rgb=max(result.rgb,0.0);
#endif
#ifdef EXPOSURE
result.rgb*=exposureLinear;
#endif
#ifdef VIGNETTE
vec2 viewportXY=gl_FragCoord.xy*vInverseScreenSize;viewportXY=viewportXY*2.0-1.0;vec3 vignetteXY1=vec3(viewportXY*vignetteSettings1.xy+vignetteSettings1.zw,1.0);float vignetteTerm=dot(vignetteXY1,vignetteXY1);float vignette=pow(vignetteTerm,vignetteSettings2.w);vec3 vignetteColor=vignetteSettings2.rgb;
#ifdef VIGNETTEBLENDMODEMULTIPLY
vec3 vignetteColorMultiplier=mix(vignetteColor,vec3(1,1,1),vignette);result.rgb*=vignetteColorMultiplier;
#endif
#ifdef VIGNETTEBLENDMODEOPAQUE
result.rgb=mix(vignetteColor,result.rgb,vignette);
#endif
#endif
#if TONEMAPPING==4
result.rgb=GT7ToneMapping(result.rgb);
#elif TONEMAPPING==3
result.rgb=PBRNeutralToneMapping(result.rgb);
#elif TONEMAPPING==2
result.rgb=ACESFitted(result.rgb);
#elif TONEMAPPING==1
const float tonemappingCalibration=1.590579;result.rgb=1.0-exp2(-tonemappingCalibration*result.rgb);
#endif
result.rgb=toGammaSpace(result.rgb);result.rgb=saturate(result.rgb);
#ifdef CONTRAST
vec3 resultHighContrast=result.rgb*result.rgb*(3.0-2.0*result.rgb);if (contrast<1.0) {result.rgb=mix(vec3(0.5,0.5,0.5),result.rgb,contrast);} else {result.rgb=mix(result.rgb,resultHighContrast,contrast-1.0);}
result.rgb=max(result.rgb,0.);
#endif
#ifdef COLORGRADING
vec3 colorTransformInput=result.rgb*colorTransformSettings.xxx+colorTransformSettings.yyy;
#ifdef COLORGRADING3D
vec3 colorTransformOutput=texture(txColorTransform,colorTransformInput).rgb;
#else
vec3 colorTransformOutput=sampleTexture3D(txColorTransform,colorTransformInput,colorTransformSettings.yz).rgb;
#endif
result.rgb=mix(result.rgb,colorTransformOutput,colorTransformSettings.www);
#endif
#ifdef COLORCURVES
float luma=getLuminance(result.rgb);vec2 curveMix=clamp(vec2(luma*3.0-1.5,luma*-3.0+1.5),vec2(0.0),vec2(1.0));vec4 colorCurve=vCameraColorCurveNeutral+curveMix.x*vCameraColorCurvePositive-curveMix.y*vCameraColorCurveNegative;result.rgb*=colorCurve.rgb;result.rgb=mix(vec3(luma),result.rgb,colorCurve.a);
#endif
#ifdef DITHER
float rand=getRand(gl_FragCoord.xy*vInverseScreenSize);float dither=mix(-ditherIntensity,ditherIntensity,rand);result.rgb=saturate(result.rgb+vec3(dither));
#endif
#define CUSTOM_IMAGEPROCESSINGFUNCTIONS_UPDATERESULT_ATEND
return result;}
#define CUSTOM_FRAGMENT_DEFINITIONS
#ifdef SHARPENS
float AMax3F1(float x,float y,float z) {return max(x,max(y,z));}
vec3 AMax3F3(vec3 x,vec3 y,vec3 z) {return max(x,max(y,z));}
float AMin3F1(float x,float y,float z) {return min(x,min(y,z));}
vec3 AMin3F3(vec3 x,vec3 y,vec3 z) {return min(x,min(y,z));}
float APrxLoRcpF1(float a) {return uintBitsToFloat(0x7ef07ebbu-floatBitsToUint(a));}
float APrxMedRcpF1(float a) {float b=uintBitsToFloat(0x7ef19fffu-floatBitsToUint(a));return b*(-b*a+2.0);}
float APrxLoRsqF1(float a) {return uintBitsToFloat(0x5f347d74u-(floatBitsToUint(a)>>1u));}

#define FSR_RCAS_LIMIT (0.25-(1.0/16.0))
uniform vec4 con;vec3 FsrRcasLoadF(ivec2 p) {return texelFetch(textureSampler,clamp(p,ivec2(0),textureSize(textureSampler,0)-ivec2(1)),0).rgb;}
vec3 sharpened() {ivec2 sp=ivec2(gl_FragCoord.xy);vec3 b=FsrRcasLoadF(sp+ivec2( 0,-1));vec3 d=FsrRcasLoadF(sp+ivec2(-1, 0));vec3 e=FsrRcasLoadF(sp);vec3 f=FsrRcasLoadF(sp+ivec2( 1, 0));vec3 h=FsrRcasLoadF(sp+ivec2( 0, 1));float bR=b.r; float bG=b.g; float bB=b.b;float dR=d.r; float dG=d.g; float dB=d.b;float eR=e.r; float eG=e.g; float eB=e.b;float fR=f.r; float fG=f.g; float fB=f.b;float hR=h.r; float hG=h.g; float hB=h.b;float bL=bB*0.5+(bR*0.5+bG);float dL=dB*0.5+(dR*0.5+dG);float eL=eB*0.5+(eR*0.5+eG);float fL=fB*0.5+(fR*0.5+fG);float hL=hB*0.5+(hR*0.5+hG);float nz=0.25*bL+0.25*dL+0.25*fL+0.25*hL-eL;nz=clamp(abs(nz)*APrxMedRcpF1(AMax3F1(AMax3F1(bL,dL,eL),fL,hL)-AMin3F1(AMin3F1(bL,dL,eL),fL,hL)),0.0,1.0);nz=-0.5*nz+1.0;float mn4R=min(AMin3F1(bR,dR,fR),hR);float mn4G=min(AMin3F1(bG,dG,fG),hG);float mn4B=min(AMin3F1(bB,dB,fB),hB);float mx4R=max(AMax3F1(bR,dR,fR),hR);float mx4G=max(AMax3F1(bG,dG,fG),hG);float mx4B=max(AMax3F1(bB,dB,fB),hB);vec2 peakC=vec2(1.0,-1.0*4.0);float hitMinR=min(mn4R,eR)*(1.0/(4.0*mx4R));float hitMinG=min(mn4G,eG)*(1.0/(4.0*mx4G));float hitMinB=min(mn4B,eB)*(1.0/(4.0*mx4B));float hitMaxR=(peakC.x-max(mx4R,eR))*(1.0/(4.0*mn4R+peakC.y));float hitMaxG=(peakC.x-max(mx4G,eG))*(1.0/(4.0*mn4G+peakC.y));float hitMaxB=(peakC.x-max(mx4B,eB))*(1.0/(4.0*mn4B+peakC.y));float lobeR=max(-hitMinR,hitMaxR);float lobeG=max(-hitMinG,hitMaxG);float lobeB=max(-hitMinB,hitMaxB);float lobe=max(-FSR_RCAS_LIMIT,min(AMax3F1(lobeR,lobeG,lobeB),0.0))*con.x;
#ifdef FSR_RCAS_DENOISE
lobe*=nz;
#endif
float rcpL=APrxMedRcpF1(4.0*lobe+1.0);float pixR=(lobe*bR+lobe*dR+lobe*hR+lobe*fR+eR)*rcpL;float pixG=(lobe*bG+lobe*dG+lobe*hG+lobe*fG+eG)*rcpL;float pixB=(lobe*bB+lobe*dB+lobe*hB+lobe*fB+eB)*rcpL;return vec3(pixR,pixG,pixB);}
#endif
layout(location = 0) out vec4 glFragColor;
void main(void)
{
#ifdef SHARPENS
vec4 result=vec4(sharpened(),1.0);
#else
vec4 result=texture(textureSampler,vUV);
#endif
#ifdef GLOWS
result.rgb+=texture(bloomBlur,vUV).rgb*bloomWeight;
#endif
result.rgb=max(result.rgb,vec3(0.));
#ifdef IMAGEPROCESSING
#ifndef FROMLINEARSPACE
result.rgb=toLinearSpace(result.rgb);
#endif
result=applyImageProcessing(result);
#else
#ifdef FROMLINEARSPACE
result=applyImageProcessing(result);
#endif
#endif
glFragColor=result;}
//@ fxaa.vert
in vec2 position;uniform vec2 texelSize;out vec2 vUV;out vec2 sampleCoordS;out vec2 sampleCoordE;out vec2 sampleCoordN;out vec2 sampleCoordW;out vec2 sampleCoordNW;out vec2 sampleCoordSE;out vec2 sampleCoordNE;out vec2 sampleCoordSW;const vec2 madd=vec2(0.5,0.5);
#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
vUV=(position*madd+madd);sampleCoordS=vUV+vec2( 0.0,1.0)*texelSize;sampleCoordE=vUV+vec2( 1.0,0.0)*texelSize;sampleCoordN=vUV+vec2( 0.0,-1.0)*texelSize;sampleCoordW=vUV+vec2(-1.0,0.0)*texelSize;sampleCoordNW=vUV+vec2(-1.0,-1.0)*texelSize;sampleCoordSE=vUV+vec2( 1.0,1.0)*texelSize;sampleCoordNE=vUV+vec2( 1.0,-1.0)*texelSize;sampleCoordSW=vUV+vec2(-1.0,1.0)*texelSize;gl_Position=vec4(position,0.0,1.0);
#define CUSTOM_VERTEX_MAIN_END
}
//@ fxaa.frag
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
#define TEXTUREFUNC(s,c,l) textureLod(s,c,l)
#else
#define TEXTUREFUNC(s,c,b) texture(s,c,b)
#endif
uniform sampler2D textureSampler;uniform vec2 texelSize;in vec2 vUV;in vec2 sampleCoordS;in vec2 sampleCoordE;in vec2 sampleCoordN;in vec2 sampleCoordW;in vec2 sampleCoordNW;in vec2 sampleCoordSE;in vec2 sampleCoordNE;in vec2 sampleCoordSW;const float fxaaQualitySubpix=1.0;const float fxaaQualityEdgeThreshold=0.166;const float fxaaQualityEdgeThresholdMin=0.0833;const vec3 kLumaCoefficients=vec3(0.2126,0.7152,0.0722);
#define FxaaLuma(rgba) dot(rgba.rgb,kLumaCoefficients)
layout(location = 0) out vec4 glFragColor;
void main(){vec2 posM;posM.x=vUV.x;posM.y=vUV.y;vec4 rgbyM=TEXTUREFUNC(textureSampler,vUV,0.0);float lumaM=FxaaLuma(rgbyM);float lumaS=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordS,0.0));float lumaE=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordE,0.0));float lumaN=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordN,0.0));float lumaW=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordW,0.0));float maxSM=max(lumaS,lumaM);float minSM=min(lumaS,lumaM);float maxESM=max(lumaE,maxSM);float minESM=min(lumaE,minSM);float maxWN=max(lumaN,lumaW);float minWN=min(lumaN,lumaW);float rangeMax=max(maxWN,maxESM);float rangeMin=min(minWN,minESM);float rangeMaxScaled=rangeMax*fxaaQualityEdgeThreshold;float range=rangeMax-rangeMin;float rangeMaxClamped=max(fxaaQualityEdgeThresholdMin,rangeMaxScaled);
#ifndef MALI
if(range<rangeMaxClamped) 
{glFragColor=rgbyM;return;}
#endif
float lumaNW=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordNW,0.0));float lumaSE=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordSE,0.0));float lumaNE=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordNE,0.0));float lumaSW=FxaaLuma(TEXTUREFUNC(textureSampler,sampleCoordSW,0.0));float lumaNS=lumaN+lumaS;float lumaWE=lumaW+lumaE;float subpixRcpRange=1.0/range;float subpixNSWE=lumaNS+lumaWE;float edgeHorz1=(-2.0*lumaM)+lumaNS;float edgeVert1=(-2.0*lumaM)+lumaWE;float lumaNESE=lumaNE+lumaSE;float lumaNWNE=lumaNW+lumaNE;float edgeHorz2=(-2.0*lumaE)+lumaNESE;float edgeVert2=(-2.0*lumaN)+lumaNWNE;float lumaNWSW=lumaNW+lumaSW;float lumaSWSE=lumaSW+lumaSE;float edgeHorz4=(abs(edgeHorz1)*2.0)+abs(edgeHorz2);float edgeVert4=(abs(edgeVert1)*2.0)+abs(edgeVert2);float edgeHorz3=(-2.0*lumaW)+lumaNWSW;float edgeVert3=(-2.0*lumaS)+lumaSWSE;float edgeHorz=abs(edgeHorz3)+edgeHorz4;float edgeVert=abs(edgeVert3)+edgeVert4;float subpixNWSWNESE=lumaNWSW+lumaNESE;float lengthSign=texelSize.x;bool horzSpan=edgeHorz>=edgeVert;float subpixA=subpixNSWE*2.0+subpixNWSWNESE;if (!horzSpan)
{lumaN=lumaW;}
if (!horzSpan) 
{lumaS=lumaE;}
if (horzSpan) 
{lengthSign=texelSize.y;}
float subpixB=(subpixA*(1.0/12.0))-lumaM;float gradientN=lumaN-lumaM;float gradientS=lumaS-lumaM;float lumaNN=lumaN+lumaM;float lumaSS=lumaS+lumaM;bool pairN=abs(gradientN)>=abs(gradientS);float gradient=max(abs(gradientN),abs(gradientS));if (pairN)
{lengthSign=-lengthSign;}
float subpixC=clamp(abs(subpixB)*subpixRcpRange,0.0,1.0);vec2 posB;posB.x=posM.x;posB.y=posM.y;vec2 offNP;offNP.x=(!horzSpan) ? 0.0 : texelSize.x;offNP.y=(horzSpan) ? 0.0 : texelSize.y;if (!horzSpan) 
{posB.x+=lengthSign*0.5;}
if (horzSpan)
{posB.y+=lengthSign*0.5;}
vec2 posN;posN.x=posB.x-offNP.x*1.5;posN.y=posB.y-offNP.y*1.5;vec2 posP;posP.x=posB.x+offNP.x*1.5;posP.y=posB.y+offNP.y*1.5;float subpixD=((-2.0)*subpixC)+3.0;float lumaEndN=FxaaLuma(TEXTUREFUNC(textureSampler,posN,0.0));float subpixE=subpixC*subpixC;float lumaEndP=FxaaLuma(TEXTUREFUNC(textureSampler,posP,0.0));if (!pairN) 
{lumaNN=lumaSS;}
float gradientScaled=gradient*1.0/4.0;float lumaMM=lumaM-lumaNN*0.5;float subpixF=subpixD*subpixE;bool lumaMLTZero=lumaMM<0.0;lumaEndN-=lumaNN*0.5;lumaEndP-=lumaNN*0.5;bool doneN=abs(lumaEndN)>=gradientScaled;bool doneP=abs(lumaEndP)>=gradientScaled;if (!doneN) 
{posN.x-=offNP.x*3.0;}
if (!doneN) 
{posN.y-=offNP.y*3.0;}
bool doneNP=(!doneN) || (!doneP);if (!doneP) 
{posP.x+=offNP.x*3.0;}
if (!doneP)
{posP.y+=offNP.y*3.0;}
if (doneNP)
{if (!doneN) lumaEndN=FxaaLuma(TEXTUREFUNC(textureSampler,posN.xy,0.0));if (!doneP) lumaEndP=FxaaLuma(TEXTUREFUNC(textureSampler,posP.xy,0.0));if (!doneN) lumaEndN=lumaEndN-lumaNN*0.5;if (!doneP) lumaEndP=lumaEndP-lumaNN*0.5;doneN=abs(lumaEndN)>=gradientScaled;doneP=abs(lumaEndP)>=gradientScaled;if (!doneN) posN.x-=offNP.x*12.0;if (!doneN) posN.y-=offNP.y*12.0;doneNP=(!doneN) || (!doneP);if (!doneP) posP.x+=offNP.x*12.0;if (!doneP) posP.y+=offNP.y*12.0;}
float dstN=posM.x-posN.x;float dstP=posP.x-posM.x;if (!horzSpan)
{dstN=posM.y-posN.y;}
if (!horzSpan) 
{dstP=posP.y-posM.y;}
bool goodSpanN=(lumaEndN<0.0) != lumaMLTZero;float spanLength=(dstP+dstN);bool goodSpanP=(lumaEndP<0.0) != lumaMLTZero;float spanLengthRcp=1.0/spanLength;bool directionN=dstN<dstP;float dst=min(dstN,dstP);bool goodSpan=directionN ? goodSpanN : goodSpanP;float subpixG=subpixF*subpixF;float pixelOffset=(dst*(-spanLengthRcp))+0.5;float subpixH=subpixG*fxaaQualitySubpix;float pixelOffsetGood=goodSpan ? pixelOffset : 0.0;float pixelOffsetSubpix=max(pixelOffsetGood,subpixH);if (!horzSpan)
{posM.x+=pixelOffsetSubpix*lengthSign;}
if (horzSpan)
{posM.y+=pixelOffsetSubpix*lengthSign;}
#ifdef MALI
if(range<rangeMaxClamped) 
{glFragColor=rgbyM;}
else
{glFragColor=TEXTUREFUNC(textureSampler,posM,0.0);}
#else
glFragColor=TEXTUREFUNC(textureSampler,posM,0.0);
#endif
}
//@ fsr1Upscale.frag
float AMax3F1(float x,float y,float z) {return max(x,max(y,z));}
vec3 AMax3F3(vec3 x,vec3 y,vec3 z) {return max(x,max(y,z));}
float AMin3F1(float x,float y,float z) {return min(x,min(y,z));}
vec3 AMin3F3(vec3 x,vec3 y,vec3 z) {return min(x,min(y,z));}
float APrxLoRcpF1(float a) {return uintBitsToFloat(0x7ef07ebbu-floatBitsToUint(a));}
float APrxMedRcpF1(float a) {float b=uintBitsToFloat(0x7ef19fffu-floatBitsToUint(a));return b*(-b*a+2.0);}
float APrxLoRsqF1(float a) {return uintBitsToFloat(0x5f347d74u-(floatBitsToUint(a)>>1u));}

uniform sampler2D textureSampler;in vec2 vUV;uniform vec4 con0;uniform vec4 con1;uniform vec4 con2;uniform vec4 con3;vec4 FsrEasuRF(vec2 p) {ivec2 texSize=textureSize(textureSampler,0);ivec2 mx=texSize-ivec2(1);ivec2 base=ivec2(floor(p*vec2(texSize)-0.5));return vec4(
texelFetch(textureSampler,clamp(base+ivec2(0,1),ivec2(0),mx),0).r,
texelFetch(textureSampler,clamp(base+ivec2(1,1),ivec2(0),mx),0).r,
texelFetch(textureSampler,clamp(base+ivec2(1,0),ivec2(0),mx),0).r,
texelFetch(textureSampler,clamp(base+ivec2(0,0),ivec2(0),mx),0).r);}
vec4 FsrEasuGF(vec2 p) {ivec2 texSize=textureSize(textureSampler,0);ivec2 mx=texSize-ivec2(1);ivec2 base=ivec2(floor(p*vec2(texSize)-0.5));return vec4(
texelFetch(textureSampler,clamp(base+ivec2(0,1),ivec2(0),mx),0).g,
texelFetch(textureSampler,clamp(base+ivec2(1,1),ivec2(0),mx),0).g,
texelFetch(textureSampler,clamp(base+ivec2(1,0),ivec2(0),mx),0).g,
texelFetch(textureSampler,clamp(base+ivec2(0,0),ivec2(0),mx),0).g);}
vec4 FsrEasuBF(vec2 p) {ivec2 texSize=textureSize(textureSampler,0);ivec2 mx=texSize-ivec2(1);ivec2 base=ivec2(floor(p*vec2(texSize)-0.5));return vec4(
texelFetch(textureSampler,clamp(base+ivec2(0,1),ivec2(0),mx),0).b,
texelFetch(textureSampler,clamp(base+ivec2(1,1),ivec2(0),mx),0).b,
texelFetch(textureSampler,clamp(base+ivec2(1,0),ivec2(0),mx),0).b,
texelFetch(textureSampler,clamp(base+ivec2(0,0),ivec2(0),mx),0).b);}
void FsrEasuTapF(
inout vec3 aC,
inout float aW,
vec2 off,
vec2 dir,
vec2 len,
float lob,
float clp,
vec3 c 
) {vec2 v;v.x=(off.x*( dir.x))+(off.y*dir.y);v.y=(off.x*(-dir.y))+(off.y*dir.x);v*=len;float d2=v.x*v.x+v.y*v.y;d2=min(d2,clp);float wB=2.0/5.0*d2+-1.0;float wA=lob*d2+-1.0;wB*=wB;wA*=wA;wB=25.0/16.0*wB+-(25.0/16.0-1.0);float w=wB*wA;aC+=c*w;aW+=w;}
void FsrEasuSetF(
inout vec2 dir,
inout float len,
vec2 pp,
bool biS,bool biT,bool biU,bool biV,
float lA,float lB,float lC,float lD,float lE
) {float w=0.0;if (biS) {w=(1.0-pp.x)*(1.0-pp.y);}
if (biT) {w=pp.x*(1.0-pp.y);}
if (biU) {w=(1.0-pp.x)*pp.y;}
if (biV) {w=pp.x*pp.y;}
float dc=lD-lC;float cb=lC-lB;float lenX=max(abs(dc),abs(cb));lenX=APrxLoRcpF1(lenX);float dirX=lD-lB;dir.x+=dirX*w;lenX=clamp(abs(dirX)*lenX,0.0,1.0);lenX*=lenX;len+=lenX*w;float ec=lE-lC;float ca=lC-lA;float lenY=max(abs(ec),abs(ca));lenY=APrxLoRcpF1(lenY);float dirY=lE-lA;dir.y+=dirY*w;lenY=clamp(abs(dirY)*lenY,0.0,1.0);lenY*=lenY;len+=lenY*w;}
vec3 FsrEasuF(
ivec2 ip,
vec4 con0,
vec4 con1,
vec4 con2,
vec4 con3
) {vec2 pp=vec2(ip)*con0.xy+con0.zw;vec2 fp=floor(pp);pp-=fp;vec2 p0=fp*con1.xy+con1.zw;vec2 p1=p0+con2.xy;vec2 p2=p0+con2.zw;vec2 p3=p0+con3.xy;vec4 bczzR=FsrEasuRF(p0);vec4 bczzG=FsrEasuGF(p0);vec4 bczzB=FsrEasuBF(p0);vec4 ijfeR=FsrEasuRF(p1);vec4 ijfeG=FsrEasuGF(p1);vec4 ijfeB=FsrEasuBF(p1);vec4 klhgR=FsrEasuRF(p2);vec4 klhgG=FsrEasuGF(p2);vec4 klhgB=FsrEasuBF(p2);vec4 zzonR=FsrEasuRF(p3);vec4 zzonG=FsrEasuGF(p3);vec4 zzonB=FsrEasuBF(p3);vec4 bczzL=bczzB*vec4(0.5)+(bczzR*vec4(0.5)+bczzG);vec4 ijfeL=ijfeB*vec4(0.5)+(ijfeR*vec4(0.5)+ijfeG);vec4 klhgL=klhgB*vec4(0.5)+(klhgR*vec4(0.5)+klhgG);vec4 zzonL=zzonB*vec4(0.5)+(zzonR*vec4(0.5)+zzonG);float bL=bczzL.x;float cL=bczzL.y;float iL=ijfeL.x;float jL=ijfeL.y;float fL=ijfeL.z;float eL=ijfeL.w;float kL=klhgL.x;float lL=klhgL.y;float hL=klhgL.z;float gL=klhgL.w;float oL=zzonL.z;float nL=zzonL.w;vec2 dir=vec2(0.0);float len=0.0;FsrEasuSetF(dir,len,pp,true, false,false,false,bL,eL,fL,gL,jL);FsrEasuSetF(dir,len,pp,false,true, false,false,cL,fL,gL,hL,kL);FsrEasuSetF(dir,len,pp,false,false,true, false,fL,iL,jL,kL,nL);FsrEasuSetF(dir,len,pp,false,false,false,true, gL,jL,kL,lL,oL);vec2 dir2=dir*dir;float dirR=dir2.x+dir2.y;bool zro=dirR<(1.0/32768.0);dirR=APrxLoRsqF1(dirR);dirR=zro ? 1.0 : dirR;dir.x=zro ? 1.0 : dir.x;dir*=vec2(dirR);len=len*0.5;len*=len;float stretch=(dir.x*dir.x+dir.y*dir.y)*APrxLoRcpF1(max(abs(dir.x),abs(dir.y)));vec2 len2=vec2(1.0+(stretch-1.0)*len,1.0+-0.5*len);float lob=0.5+((1.0/4.0-0.04)-0.5)*len;float clp=APrxLoRcpF1(lob);vec3 min4=min(AMin3F3(vec3(ijfeR.z,ijfeG.z,ijfeB.z),vec3(klhgR.w,klhgG.w,klhgB.w),vec3(ijfeR.y,ijfeG.y,ijfeB.y)),
vec3(klhgR.x,klhgG.x,klhgB.x));vec3 max4=max(AMax3F3(vec3(ijfeR.z,ijfeG.z,ijfeB.z),vec3(klhgR.w,klhgG.w,klhgB.w),vec3(ijfeR.y,ijfeG.y,ijfeB.y)),
vec3(klhgR.x,klhgG.x,klhgB.x));vec3 aC=vec3(0.0);float aW=0.0;FsrEasuTapF(aC,aW,vec2( 0.0,-1.0)-pp,dir,len2,lob,clp,vec3(bczzR.x,bczzG.x,bczzB.x)); 
FsrEasuTapF(aC,aW,vec2( 1.0,-1.0)-pp,dir,len2,lob,clp,vec3(bczzR.y,bczzG.y,bczzB.y)); 
FsrEasuTapF(aC,aW,vec2(-1.0, 1.0)-pp,dir,len2,lob,clp,vec3(ijfeR.x,ijfeG.x,ijfeB.x)); 
FsrEasuTapF(aC,aW,vec2( 0.0, 1.0)-pp,dir,len2,lob,clp,vec3(ijfeR.y,ijfeG.y,ijfeB.y)); 
FsrEasuTapF(aC,aW,vec2( 0.0, 0.0)-pp,dir,len2,lob,clp,vec3(ijfeR.z,ijfeG.z,ijfeB.z)); 
FsrEasuTapF(aC,aW,vec2(-1.0, 0.0)-pp,dir,len2,lob,clp,vec3(ijfeR.w,ijfeG.w,ijfeB.w)); 
FsrEasuTapF(aC,aW,vec2( 1.0, 1.0)-pp,dir,len2,lob,clp,vec3(klhgR.x,klhgG.x,klhgB.x)); 
FsrEasuTapF(aC,aW,vec2( 2.0, 1.0)-pp,dir,len2,lob,clp,vec3(klhgR.y,klhgG.y,klhgB.y)); 
FsrEasuTapF(aC,aW,vec2( 2.0, 0.0)-pp,dir,len2,lob,clp,vec3(klhgR.z,klhgG.z,klhgB.z)); 
FsrEasuTapF(aC,aW,vec2( 1.0, 0.0)-pp,dir,len2,lob,clp,vec3(klhgR.w,klhgG.w,klhgB.w)); 
FsrEasuTapF(aC,aW,vec2( 1.0, 2.0)-pp,dir,len2,lob,clp,vec3(zzonR.z,zzonG.z,zzonB.z)); 
FsrEasuTapF(aC,aW,vec2( 0.0, 2.0)-pp,dir,len2,lob,clp,vec3(zzonR.w,zzonG.w,zzonB.w)); 
return min(max4,max(min4,aC*vec3(1.0/aW)));}
layout(location = 0) out vec4 glFragColor;
void main() {ivec2 ip=ivec2(gl_FragCoord.xy);vec3 pix=FsrEasuF(ip,con0,con1,con2,con3);glFragColor=vec4(pix,1.0);}
//@ layer.vert
in vec2 position;uniform vec2 scale;uniform vec2 offset;uniform mat4 textureMatrix;out vec2 vUV;const vec2 madd=vec2(0.5,0.5);
#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
vec2 shiftedPosition=position*scale+offset;vUV=vec2(textureMatrix*vec4(shiftedPosition*madd+madd,1.0,0.0));gl_Position=vec4(shiftedPosition,0.0,1.0);
#define CUSTOM_VERTEX_MAIN_END
}
//@ layer.frag
in vec2 vUV;uniform sampler2D textureSampler;uniform vec4 color;
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
vec4 baseColor=texture(textureSampler,vUV);
#if defined(CONVERT_TO_GAMMA)
baseColor.rgb=toGammaSpace(baseColor.rgb);
#elif defined(CONVERT_TO_LINEAR)
baseColor.rgb=toLinearSpace(baseColor.rgb);
#endif
#ifdef ALPHATEST
if (baseColor.a<0.4)
discard;
#endif
glFragColor=baseColor*color;
#define CUSTOM_FRAGMENT_MAIN_END
}
//@ minmaxRedux.frag
in vec2 vUV;uniform sampler2D textureSampler;
#if defined(INITIAL)
uniform vec2 texSize;layout(location = 0) out vec4 glFragColor;
void main(void)
{ivec2 coord=ivec2(vUV*(texSize-1.0));float f1=texelFetch(textureSampler,coord,0).r;
#ifdef CLAMP_REDUCTION_COORDS
ivec2 edge=ivec2(texSize)-ivec2(1);float f2=texelFetch(textureSampler,min(coord+ivec2(1,0),edge),0).r;float f3=texelFetch(textureSampler,min(coord+ivec2(1,1),edge),0).r;float f4=texelFetch(textureSampler,min(coord+ivec2(0,1),edge),0).r;
#else
float f2=texelFetch(textureSampler,coord+ivec2(1,0),0).r;float f3=texelFetch(textureSampler,coord+ivec2(1,1),0).r;float f4=texelFetch(textureSampler,coord+ivec2(0,1),0).r;
#endif
#ifdef DEPTH_REDUX
#ifdef VIEW_DEPTH
float minz=3.4e38;if (f1 != 0.0) { minz=f1; }
if (f2 != 0.0) { minz=min(minz,f2); }
if (f3 != 0.0) { minz=min(minz,f3); }
if (f4 != 0.0) { minz=min(minz,f4); }
float maxz=max(max(max(f1,f2),f3),f4);
#else
float minz=min(min(min(f1,f2),f3),f4);float maxz=max(max(max(sign(1.0-f1)*f1,sign(1.0-f2)*f2),sign(1.0-f3)*f3),sign(1.0-f4)*f4);
#endif
#else
float minz=min(min(min(f1,f2),f3),f4);float maxz=max(max(max(f1,f2),f3),f4);
#endif
glFragColor=vec4(minz,maxz,0.,0.);}
#elif defined(MAIN)
uniform vec2 texSize;layout(location = 0) out vec4 glFragColor;
void main(void)
{ivec2 coord=ivec2(vUV*(texSize-1.0));vec2 f1=texelFetch(textureSampler,coord,0).rg;vec2 f2=texelFetch(textureSampler,coord+ivec2(1,0),0).rg;vec2 f3=texelFetch(textureSampler,coord+ivec2(1,1),0).rg;vec2 f4=texelFetch(textureSampler,coord+ivec2(0,1),0).rg;float minz=min(min(min(f1.x,f2.x),f3.x),f4.x);float maxz=max(max(max(f1.y,f2.y),f3.y),f4.y);glFragColor=vec4(minz,maxz,0.,0.);}
#elif defined(ONEBEFORELAST)
uniform ivec2 texSize;layout(location = 0) out vec4 glFragColor;
void main(void)
{ivec2 coord=ivec2(vUV*vec2(texSize-1));vec2 f1=texelFetch(textureSampler,coord % texSize,0).rg;vec2 f2=texelFetch(textureSampler,(coord+ivec2(1,0)) % texSize,0).rg;vec2 f3=texelFetch(textureSampler,(coord+ivec2(1,1)) % texSize,0).rg;vec2 f4=texelFetch(textureSampler,(coord+ivec2(0,1)) % texSize,0).rg;float minz=min(min(min(f1.x,f2.x),f3.x),f4.x);float maxz=max(max(max(f1.y,f2.y),f3.y),f4.y);glFragColor=vec4(minz,maxz,0.,0.);}
#elif defined(LAST)
layout(location = 0) out vec4 glFragColor;
void main(void)
{glFragColor=vec4(0.);if (true) { 
discard;}}
#endif
//@ depth.vert
in vec3 position;
#if NUM_BONE_INFLUENCERS>0
in vec4 matricesIndices;in vec4 matricesWeights;
#if NUM_BONE_INFLUENCERS>4
in vec4 matricesIndicesExtra;in vec4 matricesWeightsExtra;
#endif
#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#ifdef BONETEXTURE
uniform highp sampler2D boneSampler;uniform vec2 boneTextureInfo;
#else
uniform mat4 mBones[BonesPerMesh];
#endif
#ifdef BONES_VELOCITY_ENABLED
uniform mat4 mPreviousBones[BonesPerMesh];
#endif
#ifdef BONETEXTURE
#define inline
mat4 readMatrixFromRawSampler(sampler2D smp,float index)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4; 
int textureWidth=int(boneTextureInfo.x);int y=int(offset)/textureWidth;int x=int(offset) % textureWidth;vec4 m0=texelFetch(smp,ivec2(x+0,y),0);vec4 m1=texelFetch(smp,ivec2(x+1,y),0);vec4 m2=texelFetch(smp,ivec2(x+2,y),0);vec4 m3=texelFetch(smp,ivec2(x+3,y),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float y=floor(offset/boneTextureInfo.x);float x=offset-y*boneTextureInfo.x;float dy=1.0/boneTextureInfo.y;float dx=1.0/boneTextureInfo.x;vec4 m0=texture(smp,vec2(dx*(x+0.5),dy*(y+0.5)));vec4 m1=texture(smp,vec2(dx*(x+1.5),dy*(y+0.5)));vec4 m2=texture(smp,vec2(dx*(x+2.5),dy*(y+0.5)));vec4 m3=texture(smp,vec2(dx*(x+3.5),dy*(y+0.5))); 
return mat4(m0,m1,m2,m3);
#endif
}
#endif
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform float bakedVertexAnimationTime;
#if !defined(WEBGL2) && !defined(WEBGPU)
uniform vec2 bakedVertexAnimationTextureSizeInverted;
#endif
uniform vec4 bakedVertexAnimationSettings;uniform sampler2D bakedVertexAnimationTexture;
#ifdef INSTANCES
in vec4 bakedVertexAnimationSettingsInstanced;
#endif
#define inline
mat4 readMatrixFromRawSamplerVAT(sampler2D smp,float index,float frame)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4;int frameUV=int(frame);vec4 m0=texelFetch(smp,ivec2(offset+0,frameUV),0);vec4 m1=texelFetch(smp,ivec2(offset+1,frameUV),0);vec4 m2=texelFetch(smp,ivec2(offset+2,frameUV),0);vec4 m3=texelFetch(smp,ivec2(offset+3,frameUV),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float frameUV=(frame+0.5)*bakedVertexAnimationTextureSizeInverted.y;float dx=bakedVertexAnimationTextureSizeInverted.x;vec4 m0=texture(smp,vec2(dx*(offset+0.5),frameUV));vec4 m1=texture(smp,vec2(dx*(offset+1.5),frameUV));vec4 m2=texture(smp,vec2(dx*(offset+2.5),frameUV));vec4 m3=texture(smp,vec2(dx*(offset+3.5),frameUV));return mat4(m0,m1,m2,m3);
#endif
}
#endif

#ifdef MORPHTARGETS
uniform float morphTargetInfluences[NUM_MORPH_INFLUENCERS];
#ifdef MORPHTARGETS_TEXTURE 
uniform float morphTargetTextureIndices[NUM_MORPH_INFLUENCERS];uniform vec3 morphTargetTextureInfo;uniform highp sampler2DArray morphTargets;vec3 readVector3FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0).xyz;
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV).xyz;
#endif
}
vec4 readVector4FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0);
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV);
#endif
}
#endif
#endif


#ifdef CLIPPLANE
uniform vec4 vClipPlane;out float fClipDistance;
#endif
#ifdef CLIPPLANE2
uniform vec4 vClipPlane2;out float fClipDistance2;
#endif
#ifdef CLIPPLANE3
uniform vec4 vClipPlane3;out float fClipDistance3;
#endif
#ifdef CLIPPLANE4
uniform vec4 vClipPlane4;out float fClipDistance4;
#endif
#ifdef CLIPPLANE5
uniform vec4 vClipPlane5;out float fClipDistance5;
#endif
#ifdef CLIPPLANE6
uniform vec4 vClipPlane6;out float fClipDistance6;
#endif

#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif

uniform mat4 viewProjection;uniform vec2 depthValues;
#if defined(ALPHATEST) || defined(NEED_UV)
out vec2 vUV;uniform mat4 diffuseMatrix;
#ifdef UV1
in vec2 uv;
#endif
#ifdef UV2
in vec2 uv2;
#endif
#endif
#ifdef STORE_CAMERASPACE_Z
uniform mat4 view;out vec4 vViewPos;
#endif
#ifdef POINTSIZE
uniform float pointSize;
#endif

out float vDepthMetric;
#define CUSTOM_VERTEX_DEFINITIONS
void main(void)
{vec3 positionUpdated=position;
#ifdef UV1
vec2 uvUpdated=uv;
#endif
#ifdef UV2
vec2 uv2Updated=uv2;
#endif
#ifdef MORPHTARGETS
#ifdef MORPHTARGETS_TEXTURE
float vertexID;
#endif
#endif


#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#if NUM_BONE_INFLUENCERS>0
mat4 influence;
#ifdef BONETEXTURE
influence=readMatrixFromRawSampler(boneSampler,matricesIndices[0])*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[1])*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[2])*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[3])*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[0])*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[1])*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[2])*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[3])*matricesWeightsExtra[3];
#endif
#else
influence=mBones[int(matricesIndices[0])]*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=mBones[int(matricesIndices[1])]*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=mBones[int(matricesIndices[2])]*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=mBones[int(matricesIndices[3])]*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=mBones[int(matricesIndicesExtra[0])]*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=mBones[int(matricesIndicesExtra[1])]*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=mBones[int(matricesIndicesExtra[2])]*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=mBones[int(matricesIndicesExtra[3])]*matricesWeightsExtra[3];
#endif
#endif
finalWorld=finalWorld*influence;
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
#define BVASNAME bakedVertexAnimationSettingsInstanced
#else
#define BVASNAME bakedVertexAnimationSettings
#endif
float VATStartFrame=BVASNAME.x;float VATEndFrame=BVASNAME.y;float VATOffsetFrame=BVASNAME.z;float VATSpeed=BVASNAME.w;float totalFrames=VATEndFrame-VATStartFrame+1.0;float time=bakedVertexAnimationTime*VATSpeed/totalFrames;float frameCorrection=time<1.0 ? 0.0 : 1.0;float numOfFrames=totalFrames-frameCorrection;float VATFrameNum=fract(time)*numOfFrames;VATFrameNum=mod(VATFrameNum+VATOffsetFrame,numOfFrames);VATFrameNum=floor(VATFrameNum);VATFrameNum+=VATStartFrame+frameCorrection;mat4 VATInfluence;VATInfluence=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[0],VATFrameNum)*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[1],VATFrameNum)*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[2],VATFrameNum)*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[3],VATFrameNum)*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[0],VATFrameNum)*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[1],VATFrameNum)*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[2],VATFrameNum)*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[3],VATFrameNum)*matricesWeightsExtra[3];
#endif
finalWorld=finalWorld*VATInfluence;}
#endif

vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);
#ifdef CLIPPLANE
fClipDistance=dot(worldPos,vClipPlane);
#endif
#ifdef CLIPPLANE2
fClipDistance2=dot(worldPos,vClipPlane2);
#endif
#ifdef CLIPPLANE3
fClipDistance3=dot(worldPos,vClipPlane3);
#endif
#ifdef CLIPPLANE4
fClipDistance4=dot(worldPos,vClipPlane4);
#endif
#ifdef CLIPPLANE5
fClipDistance5=dot(worldPos,vClipPlane5);
#endif
#ifdef CLIPPLANE6
fClipDistance6=dot(worldPos,vClipPlane6);
#endif

gl_Position=viewProjection*worldPos;
#ifdef STORE_CAMERASPACE_Z
vViewPos=view*worldPos;
#else
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetric=((-gl_Position.z+depthValues.x)/(depthValues.y));
#else
vDepthMetric=((gl_Position.z+depthValues.x)/(depthValues.y));
#endif
#endif
#if defined(ALPHATEST) || defined(BASIC_RENDER)
#ifdef UV1
vUV=vec2(diffuseMatrix*vec4(uvUpdated,1.0,0.0));
#endif
#ifdef UV2
vUV=vec2(diffuseMatrix*vec4(uv2Updated,1.0,0.0));
#endif
#endif
#if defined(POINTSIZE) && !defined(WEBGPU)
gl_PointSize=pointSize;
#endif

}
//@ depth.frag
#ifdef ALPHATEST
in vec2 vUV;uniform sampler2D diffuseSampler;uniform float alphaCutOff;uniform float alphaTestFactor;
#endif
#ifdef CLIPPLANE
in float fClipDistance;
#endif
#ifdef CLIPPLANE2
in float fClipDistance2;
#endif
#ifdef CLIPPLANE3
in float fClipDistance3;
#endif
#ifdef CLIPPLANE4
in float fClipDistance4;
#endif
#ifdef CLIPPLANE5
in float fClipDistance5;
#endif
#ifdef CLIPPLANE6
in float fClipDistance6;
#endif

in float vDepthMetric;
#ifdef PACKED
vec4 pack(float depth)
{const vec4 bit_shift=vec4(255.0*255.0*255.0,255.0*255.0,255.0,1.0);const vec4 bit_mask=vec4(0.0,1.0/255.0,1.0/255.0,1.0/255.0);vec4 res=fract(depth*bit_shift);res-=res.xxyz*bit_mask;return res;}
float unpack(vec4 color)
{const vec4 bit_shift=vec4(1.0/(255.0*255.0*255.0),1.0/(255.0*255.0),1.0/255.0,1.0);return dot(color,bit_shift);}
#endif
#ifdef STORE_CAMERASPACE_Z
in vec4 vViewPos;
#endif
#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void)
{
#if defined(CLIPPLANE) || defined(CLIPPLANE2) || defined(CLIPPLANE3) || defined(CLIPPLANE4) || defined(CLIPPLANE5) || defined(CLIPPLANE6)
if (false) {}
#endif
#ifdef CLIPPLANE
else if (fClipDistance>0.0)
{discard;}
#endif
#ifdef CLIPPLANE2
else if (fClipDistance2>0.0)
{discard;}
#endif
#ifdef CLIPPLANE3
else if (fClipDistance3>0.0)
{discard;}
#endif
#ifdef CLIPPLANE4
else if (fClipDistance4>0.0)
{discard;}
#endif
#ifdef CLIPPLANE5
else if (fClipDistance5>0.0)
{discard;}
#endif
#ifdef CLIPPLANE6
else if (fClipDistance6>0.0)
{discard;}
#endif

#ifdef ALPHATEST
#ifdef ALPHAFROMRED
if (texture(diffuseSampler,vUV).r*alphaTestFactor<alphaCutOff)
discard;
#else
if (texture(diffuseSampler,vUV).a*alphaTestFactor<alphaCutOff)
discard;
#endif
#endif
#ifdef STORE_CAMERASPACE_Z
#ifdef PACKED
glFragColor=pack(vViewPos.z);
#else
glFragColor=vec4(vViewPos.z,0.0,0.0,1.0);
#endif
#else
#ifdef NONLINEARDEPTH
#ifdef PACKED
glFragColor=pack(gl_FragCoord.z);
#else
glFragColor=vec4(gl_FragCoord.z,0.0,0.0,0.0);
#endif
#else
#ifdef PACKED
glFragColor=pack(vDepthMetric);
#else
glFragColor=vec4(vDepthMetric,0.0,0.0,1.0);
#endif
#endif
#endif
}
//@ sky.vert
precision highp float;in vec3 position;
#ifdef VERTEXCOLOR
in vec4 color;
#endif
uniform mat4 world;uniform mat4 view;uniform mat4 viewProjection;
#ifdef POINTSIZE
uniform float pointSize;
#endif
out vec3 vPositionW;
#ifdef VERTEXCOLOR
out vec4 vColor;
#endif
#ifdef LOGARITHMICDEPTH
uniform float logarithmicDepthConstant;out float vFragmentDepth;
#endif

#ifdef CLIPPLANE
uniform vec4 vClipPlane;out float fClipDistance;
#endif
#ifdef CLIPPLANE2
uniform vec4 vClipPlane2;out float fClipDistance2;
#endif
#ifdef CLIPPLANE3
uniform vec4 vClipPlane3;out float fClipDistance3;
#endif
#ifdef CLIPPLANE4
uniform vec4 vClipPlane4;out float fClipDistance4;
#endif
#ifdef CLIPPLANE5
uniform vec4 vClipPlane5;out float fClipDistance5;
#endif
#ifdef CLIPPLANE6
uniform vec4 vClipPlane6;out float fClipDistance6;
#endif

#ifdef FOG
out vec3 vFogDistance;
#endif

#define CUSTOM_VERTEX_DEFINITIONS
void main(void) {
#define CUSTOM_VERTEX_MAIN_BEGIN
gl_Position=viewProjection*world*vec4(position,1.0);vec4 worldPos=world*vec4(position,1.0);vPositionW=vec3(worldPos);
#ifdef CLIPPLANE
fClipDistance=dot(worldPos,vClipPlane);
#endif
#ifdef CLIPPLANE2
fClipDistance2=dot(worldPos,vClipPlane2);
#endif
#ifdef CLIPPLANE3
fClipDistance3=dot(worldPos,vClipPlane3);
#endif
#ifdef CLIPPLANE4
fClipDistance4=dot(worldPos,vClipPlane4);
#endif
#ifdef CLIPPLANE5
fClipDistance5=dot(worldPos,vClipPlane5);
#endif
#ifdef CLIPPLANE6
fClipDistance6=dot(worldPos,vClipPlane6);
#endif

#ifdef LOGARITHMICDEPTH
vFragmentDepth=1.0+gl_Position.w;gl_Position.z=log2(max(0.000001,vFragmentDepth))*logarithmicDepthConstant;
#endif

#ifdef FOG
vFogDistance=(view*worldPos).xyz;
#endif

#ifdef VERTEXCOLOR
vColor=color;
#endif
#if defined(POINTSIZE) && !defined(WEBGPU)
gl_PointSize=pointSize;
#endif
#define CUSTOM_VERTEX_MAIN_END
}
//@ sky.frag
precision highp float;in vec3 vPositionW;
#ifdef VERTEXCOLOR
in vec4 vColor;
#endif
#ifdef CLIPPLANE
in float fClipDistance;
#endif
#ifdef CLIPPLANE2
in float fClipDistance2;
#endif
#ifdef CLIPPLANE3
in float fClipDistance3;
#endif
#ifdef CLIPPLANE4
in float fClipDistance4;
#endif
#ifdef CLIPPLANE5
in float fClipDistance5;
#endif
#ifdef CLIPPLANE6
in float fClipDistance6;
#endif

uniform vec3 cameraPosition;uniform vec3 cameraOffset;uniform vec3 up;uniform float luminance;uniform float turbidity;uniform float rayleigh;uniform float mieCoefficient;uniform float mieDirectionalG;uniform vec3 sunPosition;uniform float cloudiness;
#ifdef SKY_RAW_HDR_OUTPUT
uniform float maxColorValue;
#endif
#ifdef LOGARITHMICDEPTH

#endif
#ifdef LOGARITHMICDEPTH
uniform float logarithmicDepthConstant;in float vFragmentDepth;
#endif

#ifdef FOG
#define FOGMODE_NONE 0.
#define FOGMODE_EXP 1.
#define FOGMODE_EXP2 2.
#define FOGMODE_LINEAR 3.
#define E 2.71828
uniform vec4 vFogInfos;uniform vec3 vFogColor;in vec3 vFogDistance;float CalcFogFactor()
{float fogCoeff=1.0;float fogStart=vFogInfos.y;float fogEnd=vFogInfos.z;float fogDensity=vFogInfos.w;float fogDistance=length(vFogDistance);if (FOGMODE_LINEAR==vFogInfos.x)
{fogCoeff=(fogEnd-fogDistance)/(fogEnd-fogStart);}
else if (FOGMODE_EXP==vFogInfos.x)
{fogCoeff=1.0/pow(E,fogDistance*fogDensity);}
else if (FOGMODE_EXP2==vFogInfos.x)
{fogCoeff=1.0/pow(E,fogDistance*fogDistance*fogDensity*fogDensity);}
return clamp(fogCoeff,0.0,1.0);}
#endif

const float e=2.71828182845904523536028747135266249775724709369995957;const float pi=3.141592653589793238462643383279502884197169;const float n=1.0003;const float N=2.545E25;const float pn=0.035;const vec3 lambda=vec3(680E-9,550E-9,450E-9);const vec3 K=vec3(0.686,0.678,0.666);const float v=4.0;const float rayleighZenithLength=8.4E3;const float mieZenithLength=1.25E3;const float EE=1000.0;const float sunAngularDiameterCos=0.999956676946448443553574619906976478926848692873900859324;const float cutoffAngle=pi/1.95;const float steepness=1.5;const float CLOUD_TAU_MAX=15.0;const float CLOUD_G=0.5;const float CLOUD_G_BACK=-0.5;const float CLOUD_BACK_WEIGHT=0.2;vec3 totalRayleigh(vec3 lambda)
{return (8.0*pow(pi,3.0)*pow(pow(n,2.0)-1.0,2.0)*(6.0+3.0*pn))/(3.0*N*pow(lambda,vec3(4.0))*(6.0-7.0*pn));}
vec3 simplifiedRayleigh()
{return 0.0005/vec3(94,40,18);}
float rayleighPhase(float cosTheta)
{ 
return (3.0/(16.0*pi))*(1.0+pow(cosTheta,2.0));}
vec3 totalMie(vec3 lambda,vec3 K,float T)
{float c=(0.2*T )*10E-18;return 0.434*c*pi*pow((2.0*pi)/lambda,vec3(v-2.0))*K;}
float hgPhase(float cosTheta,float g)
{return (1.0/(4.0*pi))*((1.0-pow(g,2.0))/pow(1.0-2.0*g*cosTheta+pow(g,2.0),1.5));}
float cloudPhase(float cosTheta,float gForward)
{return mix(hgPhase(cosTheta,gForward),hgPhase(cosTheta,CLOUD_G_BACK),CLOUD_BACK_WEIGHT);}
float sunIntensity(float zenithAngleCos)
{return EE*max(0.0,1.0-exp((-(cutoffAngle-acos(zenithAngleCos))/steepness)));}
float A=0.15;float B=0.50;float C=0.10;float D=0.20;float EEE=0.02;float F=0.30;float W=1000.0;vec3 Uncharted2Tonemap(vec3 x)
{return ((x*(A*x+C*B)+D*EEE)/(x*(A*x+B)+D*F))-EEE/F;}
#if DITHER
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

#endif
#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#if defined(CLIPPLANE) || defined(CLIPPLANE2) || defined(CLIPPLANE3) || defined(CLIPPLANE4) || defined(CLIPPLANE5) || defined(CLIPPLANE6)
if (false) {}
#endif
#ifdef CLIPPLANE
else if (fClipDistance>0.0)
{discard;}
#endif
#ifdef CLIPPLANE2
else if (fClipDistance2>0.0)
{discard;}
#endif
#ifdef CLIPPLANE3
else if (fClipDistance3>0.0)
{discard;}
#endif
#ifdef CLIPPLANE4
else if (fClipDistance4>0.0)
{discard;}
#endif
#ifdef CLIPPLANE5
else if (fClipDistance5>0.0)
{discard;}
#endif
#ifdef CLIPPLANE6
else if (fClipDistance6>0.0)
{discard;}
#endif

/**
*--------------------------------------------------------------------------------------------------
* Sky Color
*--------------------------------------------------------------------------------------------------
*/
float sunfade=1.0-clamp(1.0-exp((sunPosition.y/450000.0)),0.0,1.0);float rayleighCoefficient=rayleigh-(1.0*(1.0-sunfade));vec3 sunDirection=normalize(sunPosition);float sunE=sunIntensity(dot(sunDirection,up));vec3 betaR=simplifiedRayleigh()*rayleighCoefficient;vec3 betaM=totalMie(lambda,K,turbidity)*mieCoefficient;float zenithAngle=acos(max(0.0,dot(up,normalize(vPositionW-cameraPosition+cameraOffset))));float sR=rayleighZenithLength/(cos(zenithAngle)+0.15*pow(93.885-((zenithAngle*180.0)/pi),-1.253));float sM=mieZenithLength/(cos(zenithAngle)+0.15*pow(93.885-((zenithAngle*180.0)/pi),-1.253));vec3 Fex=exp(-(betaR*sR+betaM*sM));float cosTheta=dot(normalize(vPositionW-cameraPosition),sunDirection);float rPhase=rayleighPhase(cosTheta*0.5+0.5);vec3 betaRTheta=betaR*rPhase;float mPhase=hgPhase(cosTheta,mieDirectionalG);vec3 betaMTheta=betaM*mPhase;vec3 Lin=pow(sunE*((betaRTheta+betaMTheta)/(betaR+betaM))*(1.0-Fex),vec3(1.5));Lin*=mix(vec3(1.0),pow(sunE*((betaRTheta+betaMTheta)/(betaR+betaM))*Fex,vec3(1.0/2.0)),clamp(pow(1.0-dot(up,sunDirection),5.0),0.0,1.0));vec3 direction=normalize(vPositionW-cameraPosition);float theta=acos(direction.y);float phi=atan(direction.z,direction.x);vec2 uv=vec2(phi,theta)/vec2(2.0*pi,pi)+vec2(0.5,0.0);vec3 L0=vec3(0.1)*Fex;float sundiskTerm;if (cloudiness>0.0) {float cloudTau=cloudiness*CLOUD_TAU_MAX;float cloudT=exp(-cloudTau);float cloudG=CLOUD_G*cloudT;float omegaSun=2.0*pi*(1.0-sunAngularDiameterCos);float sharpDisk=smoothstep(sunAngularDiameterCos,sunAngularDiameterCos+0.00002,cosTheta);sundiskTerm=cloudT*sharpDisk+(1.0-cloudT)*omegaSun*cloudPhase(cosTheta,cloudG);} else {sundiskTerm=smoothstep(sunAngularDiameterCos,sunAngularDiameterCos+0.00002,cosTheta);}
L0+=(sunE*19000.0*Fex)*sundiskTerm;vec3 texColor=(Lin+L0);texColor*=0.04 ;texColor+=vec3(0.0,0.001,0.0025)*0.3;
#ifdef SKY_RAW_HDR_OUTPUT
vec3 retColor=texColor*luminance;
#else
vec3 whiteScale=1.0/Uncharted2Tonemap(vec3(W));float g_fMaxLuminance=1.0;float fLumScaled=0.1/luminance;float fLumCompressed=(fLumScaled*(1.0+(fLumScaled/(g_fMaxLuminance*g_fMaxLuminance))))/(1.0+fLumScaled);float ExposureBias=fLumCompressed;vec3 curr=Uncharted2Tonemap((log2(2.0/pow(luminance,4.0)))*texColor);vec3 retColor=curr*whiteScale;
#endif
/**
*--------------------------------------------------------------------------------------------------
* Sky Color
*--------------------------------------------------------------------------------------------------
*/
float alpha=1.0;
#ifdef VERTEXCOLOR
retColor.rgb*=vColor.rgb;
#endif
#if defined(VERTEXALPHA) || defined(INSTANCESCOLOR) && defined(INSTANCES)
alpha*=vColor.a;
#endif
#if DITHER
retColor.rgb+=dither(gl_FragCoord.xy,0.5);
#endif
#ifdef SKY_RAW_HDR_OUTPUT
vec4 color=vec4(clamp(retColor.rgb,0.0,maxColorValue),alpha);
#else
vec4 color=clamp(vec4(retColor.rgb,alpha),0.0,1.0);
#endif
#ifdef LOGARITHMICDEPTH
gl_FragDepth=log2(vFragmentDepth)*logarithmicDepthConstant*0.5;
#endif

#ifdef FOG
float fog=CalcFogFactor();
#ifdef PBR
fog=toLinearSpace(fog);
#endif
color.rgb=mix(vFogColor,color.rgb,fog);
#endif

glFragColor=color;
#ifndef SKY_RAW_HDR_OUTPUT
#ifdef IMAGEPROCESSINGPOSTPROCESS
glFragColor.rgb=pow(glFragColor.rgb,vec3(2.2));
#endif

#endif
#define CUSTOM_FRAGMENT_MAIN_END
}
//@ sultanSmoke.vert
precision highp float;
in vec3 position; // a corner, and which puff of the plume it belongs to
uniform mat4 viewProjection;
uniform vec3 up;
uniform float time;
uniform vec4 shape; // how high it rises, how wide a puff grows, plumes a second, puffs in a plume
uniform vec2 wind;
out vec2 vCorner;
out vec2 vLife; // age 0..1 and a number of its own
#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif

void main(void) {
	#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

	float power = finalWorld[0][0];
	float seed = finalWorld[1][1];
	float own = fract(sin(seed * 12.9898 + position.z * 78.233) * 43758.5453);
	float age = fract(time * shape.z * (0.85 + 0.3 * fract(seed * 7.13)) + own * 0.35 + position.z / shape.w + seed);
	vec3 at = finalWorld[3].xyz;
	at.y += shape.x * age * power;
	at.xz += (wind * age * age + vec2(own - 0.5, fract(own * 7.7) - 0.5) * shape.y * age) * power;
	float size = shape.y * power * (0.3 + 0.9 * sqrt(age)) * (0.75 + 0.5 * own);
	at += (vec3(1.0, 0.0, 0.0) * position.x + up * position.y) * size * 0.5;
	vCorner = position.xy;
	vLife = vec2(age, own);
	gl_Position = viewProjection * vec4(at, 1.0);
}
//@ sultanSmoke.frag
precision highp float;
in vec2 vCorner;
in vec2 vLife;
uniform vec4 young; // colour and density at the start
uniform vec3 old;
layout(location = 0) out vec4 glFragColor;
void main(void) {
	float a = atan(vCorner.y, vCorner.x) + vLife.y * 6.28;
	float r = length(vCorner) * (1.0 + 0.10 * sin(a * 3.0) + 0.07 * sin(a * 5.0 + vLife.y * 9.0));
	float puff = 1.0 - smoothstep(0.15, 0.95, r);
	float lit = 0.88 + 0.14 * vCorner.y;
	glFragColor = vec4(mix(young.rgb, old, vLife.x) * lit, puff * young.a * smoothstep(0.0, 0.08, vLife.x) * (1.0 - vLife.x) * (1.0 - 0.4 * vLife.x));
}
//@ sultanDice.frag
// Random numbers for the corners of 512 x 512 squares around the middle of the map, as scHash has them: of a square's own corner, the
// ones to the east and north of it, and the one across. Drawn once; scNoise reads here what it would work out for every pixel again.
precision highp float;
float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float corner(ivec2 c) { return scHash(vec2(((c + 256) & 511) - 256)); }
layout(location = 0) out vec4 glFragColor;
void main(void) {
	ivec2 c = ivec2(gl_FragCoord.xy);
	glFragColor = vec4(corner(c), corner(c + ivec2(1, 0)), corner(c + ivec2(0, 1)), corner(c + ivec2(1, 1)));
}

//@ sultanSkies.frag
// The clouds as scClouds has them before they get their edges, on a sheet that covers the map and what the slanting sun reaches.
// They are soft, so few points of them say as much as working them out for every pixel, and at every step of a sunbeam.
precision highp float;
in vec2 vUV;
uniform float scTime;
float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scNoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	vec2 q = (vUV - 0.5) * vec2(28000.0, 24000.0) / 2300.0 + scTime * vec2(-0.026, -0.011);
	glFragColor = vec4(scNoise(q) * 0.55 + scNoise(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scNoise(q * 4.7 + 3.1) * 0.15, 0.0, 0.0, 1.0);
}
//@ sultanAir.frag
precision highp float;
in vec2 vUV;
uniform sampler2D textureSampler;
uniform highp sampler2D depthSampler;
uniform vec4 lens; // the projection: width, height, and how depth is squeezed
uniform vec2 size;
uniform vec2 turn; // which frame this is, how strong the occlusion is
uniform mat4 stand; // the camera in the world
uniform sampler2D valleys; // how deep in a valley, height of the land, how near the mountains
uniform sampler2D scClimate;
uniform vec2 scHalf;
uniform vec4 scSun;
uniform float scTime;
uniform vec4 state; // distance to the middle of the view, winter, looks along a sunbeam
uniform vec3 light;
uniform float haze[9];
uniform float fog[9]; // on open ground
uniform sampler2D lamps; // light near the lamps, and the glow of whole towns
uniform vec4 cells[5];
uniform vec4 flash; // lightning: place and brightness
uniform vec4 dust; // a sandstorm: place, reach and strength
uniform vec4 day[9];
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}

float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}

float scColumn(float x) {
	return clamp(x / 17900.0 + 0.5, 0.0, 1.0) * 8.0;
}
#define LOOKS 12
vec2 grid, corner; // from a pixel to its place at a depth of 1
vec3 placeAt(ivec2 cell) {
	cell = clamp(cell, ivec2(0), ivec2(size) - 1);
	float z = lens.w / (texelFetch(depthSampler, cell, 0).r * 2.0 - 1.0 - lens.z);
	return vec3((vec2(cell) * grid + corner) * z, z);
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	grid = 2.0 / (size * lens.xy);
	corner = (1.0 / size - 1.0) / lens.xy;
	ivec2 cell = ivec2(gl_FragCoord.xy);
	vec4 color = texelFetch(textureSampler, cell, 0);
	bool empty = texelFetch(depthSampler, cell, 0).r > 0.99999;
	vec3 here = placeAt(cell);
	float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * turn.x, vec2(0.06711056, 0.00583715))));
	if (!empty && turn.y > 0.0) {
		// the slope from the nearer neighbour on either side, or edges would bend it
		vec3 r = placeAt(cell + ivec2(1, 0)) - here, l = here - placeAt(cell - ivec2(1, 0));
		vec3 u = placeAt(cell + ivec2(0, 1)) - here, d = here - placeAt(cell - ivec2(0, 1));
		vec3 normal = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
		if (dot(normal, here) > 0.0) normal = -normal;
		float reach = clamp(here.z * 0.022, 7.0, 60.0);
		float wide = reach / here.z * lens.y * 0.5 * size.y;
		float hidden = 0.0, within = 1.0 / (reach * reach);
		vec2 way = vec2(cos(grain * 6.2832), sin(grain * 6.2832));
		for (int i = 0; i < LOOKS; i++) {
			float t = (float(i) + grain) / float(LOOKS);
			vec3 to = placeAt(cell + ivec2(round(way * max(1.5, wide * t)))) - here;
			way = vec2(way.x * -0.73739372 - way.y * 0.67546318, way.x * 0.67546318 + way.y * -0.73739372); // on by 2.4
			float far = dot(to, to);
			hidden += max(0.0, dot(to, normal) * inversesqrt(far + 0.0001) - 0.12) * max(0.0, 1.0 - far * within);
		}
		color.rgb *= max(0.0, 1.0 - hidden * turn.y / float(LOOKS));
	}

	vec3 eye = stand[3].xyz;
	vec3 ray = normalize(mat3(stand) * vec3((vUV * 2.0 - 1.0) / lens.xy, 1.0));
	float long_ = empty ? eye.y / max(-ray.y, 0.05) : length(here);
	vec3 p = eye + ray * long_;
	float column = scColumn(p.x);
	int west = int(min(column, 7.0));
	vec4 hour = mix(day[west], day[west + 1], column - float(west));
	float misty = mix(haze[west], haze[west + 1], column - float(west));

	vec2 spot = clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0);
	vec4 valley = texture(valleys, spot);
	float inside = 1.0 - smoothstep(0.985, 1.0, max(abs(p.x) / scHalf.x, abs(p.z) / scHalf.y));
	float over = max(0.0, p.y - 10.0 - valley.g * 400.0); // above the ground
	float upHigh = smoothstep(2200.0, 9000.0, state.x); // realm colours and names stay readable from high up
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	float slant = clamp(length(scSun.xy) / 1400.0, 0.15, 1.0); // the flatter the sun, the longer its way through the air
	float sunward = 0.5 + 0.5 * dot(ray, toSun);

	// lamps and torches light the walls and the ground around them
	vec2 lamp = hour.a > 0.02 ? texture(lamps, spot).rg * hour.a : vec2(0.0);
	if (lamp.g > 0.0) {
		float lit = lamp.r * exp(-over / 38.0) + lamp.g * 0.16 * exp(-over / 70.0);
		// what glows by itself stays as it is
		color.rgb += min(color.rgb, 0.6) / max(hour.rgb, vec3(0.3)) * vec3(0.92, 0.60, 0.30) * lit * 0.62 * (1.0 - smoothstep(0.55, 1.0, color.r));
	}

	// rain, snow and sand: how much of them hangs over this place
	float ragged = 0.5;
	vec2 fall = vec2(0.0);
	if (cells[0].w != 0.0 || cells[1].w != 0.0 || cells[2].w != 0.0 || cells[3].w != 0.0 || cells[4].w != 0.0) {
		ragged = scNoise(p.xz / 420.0 + scTime * 0.02);
		for (int i = 0; i < 5; i++) {
			float here = abs(cells[i].w) * (1.0 - smoothstep(0.45, 1.0, length(p.xz - cells[i].xy) / max(cells[i].z, 1.0) + (ragged - 0.5) * 0.5));
			if (cells[i].w < 0.0) fall.y = max(fall.y, here);
			else fall.x = max(fall.x, here);
		}
		// under a storm the light turns dark and blue, and colours fade
		vec3 storm = mix(color.rgb, vec3(dot(color.rgb, vec3(0.3, 0.55, 0.15))), 0.30 * fall.x) * mix(vec3(1.0), vec3(0.80, 0.86, 0.94), fall.x * mix(1.0, 0.55, upHigh));
		color.rgb = storm;
	}
	// lightning throws hard light on everything around it
	if (flash.w > 0.0) {
		vec2 off = p.xz - flash.xy;
		color.rgb += (color.rgb * 1.7 + 0.05) * vec3(0.75, 0.88, 1.25) * flash.w * exp(-dot(off, off) / 2200000.0);
	}

	// mist lies on the ground and thins out upwards, so that crowns, roofs and peaks stand out of it.
	// neither a valley nor a mountain foot: nothing for the mist to lie on
	if (max(valley.r * 1.45, valley.b) > 0.02 && inside > 0.0 && max(misty * valley.r, valley.b) > 0.0) {
		float drifting = scNoise(p.xz / 520.0 + scTime * vec2(-0.025, 0.012)) * 0.5 + scNoise(p.xz / 190.0 - scTime * vec2(0.03, 0.01)) * 0.32 + scNoise(p.xz / 74.0 + scTime * vec2(-0.04, 0.03)) * 0.18;
		// it has no edge: the deeper the hollow the thicker it gets, and drifts tear it open
		float hollow = misty * valley.r * smoothstep(-0.15, 1.15, valley.r * 0.5 + drifting * 0.9) * exp(-over / 26.0) * mix(0.62, 0.20, upHigh);
		float foot = smoothstep(0.0, 0.9, valley.b) * smoothstep(0.18, 0.78, drifting + valley.b * 0.12) * (0.42 + 0.4 * misty + 0.15 * state.y) * exp(-over / 38.0) * (1.0 - 0.75 * smoothstep(4000.0, 9000.0, state.x)); // circles around every mountain from high up
		vec3 white = mix(vec3(0.80, 0.84, 0.89), vec3(0.90, 0.89, 0.87), misty) * hour.rgb;
		color.rgb = mix(color.rgb, white, max(hollow, foot) * inside);
	}

	// every ridge further away is a little paler and bluer, the heights rise out of the thickest of it
	float away = max(0.0, long_ / state.x - 0.90);
	float pale = (1.0 - exp(-away * (0.52 + 0.35 * misty + 0.26 * state.y + 0.5 * fall.x + 0.9 * fall.y))) * mix(1.0, 0.62, smoothstep(60.0, 320.0, p.y)) * 0.72;
	// towards a low sun the distance glows
	float golden = pow(sunward, 5.0) * smoothstep(0.35, 1.0, slant) * scSun.z;
	color.rgb = mix(color.rgb, mix(vec3(0.60, 0.71, 0.83), light * vec3(1.08, 0.92, 0.80), golden * 0.75) * hour.rgb, pale);
	color.rgb += light * vec3(1.0, 0.72, 0.42) * golden * 0.07 * (1.0 - 0.6 * upHigh);

	// fog on open ground: a low sheet that drifts and tears, thicker where one looks through it at a slant and where it is wet
	float lying = mix(fog[west], fog[west + 1], column - float(west));
	lying = max(lying, 0.20 * fall.x * (1.0 - upHigh)); // rain steams on the ground
	if (lying > 0.004 && inside > 0.0) {
		float deep = 30.0;
		// two heights drift past each other, which gives it body when the camera moves
		float rise = 1.0 / max(-ray.y, 0.25);
		vec2 low = p.xz, high = p.xz - ray.xz * rise * 34.0, wind = scTime * vec2(-13.0, 6.0);
		vec2 bend = vec2(scNoise((low + wind) / 430.0), scNoise((low + wind) / 430.0 + 17.0)) * 260.0;
		float sheet = scNoise((low + bend + wind) / 760.0) * 0.6 + scNoise((low + bend * 0.6 + wind * 1.5) / 270.0) * 0.4;
		float wisps = scNoise((high + bend + wind * 2.0) / 125.0) * 0.6 + scNoise((high - wind) / 58.0) * 0.4;
		float body = smoothstep(0.36, 0.78, sheet + (wisps - 0.5) * 0.36 + (lying - 0.6) * 0.3);
		body *= 0.72 + 0.5 * valley.r + 0.35 * scWet(p.xz);
		body *= mix(0.6, 1.0, smoothstep(1.0, 10.0, valley.g * 400.0)); // less over the water
		float through = body * lying * exp(-over / deep) * min(rise, 2.6) * 1.9;
		float cover = (1.0 - exp(-through)) * mix(0.66, 0.32, upHigh) * inside;
		// grey-blue in the shade of the clouds, bright in the gaps between them, and gold towards the low sun
		float glow = sunward * sunward * sunward * scSun.z;
		float gap = 1.0 - scCloud(p.xz);
		vec3 milk = mix(vec3(0.74, 0.79, 0.86), vec3(0.92, 0.93, 0.93), hour.g) * hour.rgb * mix(1.0, 0.78 + 0.34 * gap, scSun.z) + light * glow * 0.45 * (0.35 + 0.85 * gap);
		milk += vec3(1.0, 0.58, 0.27) * (lamp.g * 0.26 + lamp.r * 0.12); // the lamps of a town colour the fog around it
		color.rgb = mix(color.rgb, milk, cover) + color.rgb * cover * smoothstep(0.75, 1.3, max(color.r, color.g)) * 0.7; // lamps shine through
	}

	// a wall of sand rolls over the desert
	if (dust.w > 0.0 && inside > 0.0) {
		vec2 q = p.xz - ray.xz / max(-ray.y, 0.25) * 60.0;
		float far = length(q - dust.xy) / dust.z;
		if (far < 1.35) {
			vec2 gale = scTime * vec2(-150.0, -34.0);
			float billow = scGrit((q + gale) / vec2(300.0, 150.0)) * 0.55 + scGrit((q + gale * 1.6) / vec2(120.0, 42.0)) * 0.30 + scGrit((q + gale * 2.3) / vec2(60.0, 13.0)) * 0.15;
			float thick = (1.0 - smoothstep(0.35, 1.0, far + (billow - 0.5) * 0.7)) * dust.w * exp(-over / 170.0);
			color.rgb = mix(color.rgb, mix(vec3(0.60, 0.43, 0.26), vec3(0.86, 0.69, 0.46), billow) * hour.rgb, thick * mix(0.80, 0.45, upHigh) * (0.55 + 0.6 * billow));
		}
	}

	// where the sun finds a gap in the clouds its light shows in the air
	int looks = int(state.z);
	if (looks > 0 && scSun.z > 0.05) {
		float from = eye.y > 620.0 ? (eye.y - 620.0) / max(-ray.y, 0.05) : 0.0;
		float through = max(0.0, long_ - from), lit = 0.0, most = 0.0;
		for (int i = 0; i < looks; i++) {
			vec3 q = eye + ray * (from + through * (float(i) + grain) / float(looks));
			float dense = 1.0 - 0.6 * q.y / 620.0;
			lit += (1.0 - scClouds(q.xz + scSun.xy * (1.0 - q.y / 620.0), scSun.w)) * dense;
			most += dense;
		}
		float shaft = smoothstep(0.35, 1.0, lit / max(most, 0.001)) * scSun.z * min(1.0, through / 1900.0);
		// mist and rain give the light something to fall on
		color.rgb += light * hour.rgb * shaft * slant * (0.19 + 0.16 * min(1.0, lying + misty)) * (0.6 + 0.8 * sunward);
	}
	// what the sun reaches is warm, what it does not only sees the blue sky
	float bright = dot(color.rgb, vec3(0.25, 0.60, 0.15));
	float open_ = (1.0 - hour.a) * (0.35 + 0.65 * scSun.z) * (1.0 - 0.5 * upHigh);
	color.rgb *= mix(vec3(1.0), mix(vec3(0.89, 0.965, 1.13), vec3(1.05, 1.0, 0.94), smoothstep(0.14, 0.72, bright)), open_ * (0.55 + 0.3 * state.y));
	glFragColor = color;
}
//@ sultanBloom.frag
// The glow is soft, so it is worked out at every few places only, one of them beyond each edge. Catmull-Rom fills in the rest.
precision highp float;
uniform highp sampler2D textureSampler;
uniform float every; // pixels from one of these places to the next
vec4 weigh(float f) { return vec4(f * (-0.5 + f * (1.0 - 0.5 * f)), 1.0 + f * f * (-2.5 + 1.5 * f), f * (0.5 + f * (2.0 - 1.5 * f)), f * f * (-0.5 + 0.5 * f)); }
layout(location = 0) out vec4 glFragColor;
void main(void) {
	vec2 at = floor(gl_FragCoord.xy) / every + 1.0, first = floor(at);
	vec4 across = weigh(at.x - first.x), down = weigh(at.y - first.y);
	ivec2 from = ivec2(first) - 1;
	vec3 sum = vec3(0.0);
	for (int y = 0; y < 4; y++) {
		vec3 row = vec3(0.0);
		for (int x = 0; x < 4; x++) row += texelFetch(textureSampler, from + ivec2(x, y), 0).rgb * across[x];
		sum += row * down[y];
	}
	glFragColor = vec4(max(sum, 0.0), 1.0);
}
//@ sultanAurora.vert
precision highp float;
in vec3 position;
in vec2 uv;
uniform mat4 viewProjection;
uniform float time;
out vec2 vUv;
void main(void) {
	vUv = uv;
	vec3 p = position;
	p.z += 170.0 * sin(uv.x * 3.1 + time * 0.11) + 70.0 * sin(uv.x * 9.0 - time * 0.17);
	gl_Position = viewProjection * vec4(p, 1.0);
}
//@ sultanAurora.frag
precision highp float;
in vec2 vUv;
uniform float time;
uniform float strength;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
layout(location = 0) out vec4 glFragColor;
void main(void) {
	// tall rays that run along the curtain, and folds that light up one after the other
	float rays = noise(vUv.x * 46.0 + time * 0.5) * 0.55 + noise(vUv.x * 130.0 - time * 0.7) * 0.45;
	float folds = smoothstep(0.35, 0.85, noise(vUv.x * 5.0 - time * 0.09) * 0.7 + noise(vUv.x * 2.0 + time * 0.05) * 0.5);
	float tall = 0.45 + 0.55 * rays;
	float up = vUv.y / tall;
	float veil = smoothstep(0.0, 0.10, vUv.y) * exp(-up * 2.6) * (1.0 - smoothstep(0.8, 1.0, up));
	vec3 hue = mix(vec3(0.16, 0.95, 0.48), vec3(0.52, 0.22, 0.85), smoothstep(0.15, 0.75, up));
	float ends = smoothstep(0.0, 0.12, fract(vUv.x / 6.0)) * smoothstep(1.0, 0.88, fract(vUv.x / 6.0));
	glFragColor = vec4(hue * veil * folds * (0.4 + 0.8 * rays) * ends * strength, 0.0);
}
//@ sultanCap.vert
precision highp float;
in vec3 position;
uniform mat4 viewProjection;
uniform vec3 right;
uniform vec3 up;
uniform vec3 eye;
uniform float time;
out vec2 vCorner;
out vec3 vOwn; // a number of its own, how thick it is now, how large
#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif

void main(void) {
	#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

	float wide = finalWorld[0][0], own = finalWorld[1][1], half_ = finalWorld[2][2];
	// from one side of the summit to the other, thickest over the top
	float t = fract(time * 0.0065 * (0.8 + 0.4 * own) + own * 7.31);
	vec3 at = finalWorld[3].xyz;
	at.xz += vec2(0.92, 0.39) * (t - 0.5) * half_ * 1.5;
	at.y += (4.0 * t * (1.0 - t) - 0.6) * half_ * 0.16;
	at += normalize(eye - at) * wide * 0.35; // in front of the rock rather than cut by it
	at += (right * position.x + up * position.y * 0.62) * wide;
	vCorner = position.xy;
	vOwn = vec3(own, sin(t * 3.14159), wide);
	gl_Position = viewProjection * vec4(at, 1.0);
}
//@ sultanCap.frag
precision highp float;
in vec2 vCorner;
in vec3 vOwn;
uniform float time;
uniform float strength;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	vec2 q = vCorner * 2.1 + vOwn.x * 60.0 + vec2(-time * 0.02, 0.0);
	float billow = noise(q) * 0.5 + noise(q * 2.3 + 4.0) * 0.3 + noise(q * 5.1 + 9.0) * 0.2;
	float body = 1.0 - smoothstep(0.1, 1.0, length(vCorner));
	float thick = smoothstep(0.28, 0.85, body * 0.9 + (billow - 0.5) * 0.9);
	vec3 color = mix(vec3(0.66, 0.70, 0.77), vec3(0.97, 0.96, 0.94), smoothstep(-0.5, 0.55, vCorner.y + (billow - 0.5) * 1.2));
	glFragColor = vec4(color, thick * vOwn.y * strength);
}
//@ sultanVeil.vert
precision highp float;
in vec3 position;
uniform mat4 back; // from the screen to the world
out vec4 vFar;
void main(void) {
	vFar = back * vec4(position.xy, 0.5, 1.0);
	gl_Position = vec4(position.xy, 0.5, 1.0);
}
//@ sultanVeil.frag
precision highp float;
in vec4 vFar;
uniform vec3 eye;
uniform vec4 day[9]; // tint and darkness from west to east

float scColumn(float x) {
	return clamp(x / 17900.0 + 0.5, 0.0, 1.0) * 8.0;
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	// where on the map this point of the screen lies, as dawn and dusk come from the east
	vec3 ray = vFar.xyz / vFar.w - eye;
	float at = scColumn(eye.x + ray.x * eye.y / max(-ray.y, length(ray) * 0.05));
	int i = int(min(at, 7.0));
	glFragColor = vec4(mix(day[i].rgb, day[i + 1].rgb, at - float(i)), 1.0);
}
//@ sultanGlow.vert
precision highp float;
in vec3 position;
in vec4 color;
uniform mat4 viewProjection;
uniform vec4 day[9];
// 1 for lamps that follow the darkness where they stand, their strength by night and on winter days, and how much of the latter goes at night
uniform vec4 local;
out vec4 vGlow;
#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif


float scColumn(float x) {
	return clamp(x / 17900.0 + 0.5, 0.0, 1.0) * 8.0;
}
void main(void) {
	#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

	vGlow = color;
	if (local.x > 0.5) {
		float at = scColumn(finalWorld[3].x);
		int i = int(min(at, 7.0));
		float dark = mix(day[i].a, day[i + 1].a, at - float(i));
		vGlow.a *= dark * local.y + local.z * (1.0 - local.w * dark);
	}
	gl_Position = viewProjection * finalWorld * vec4(position, 1.0);
}
//@ sultanGlow.frag
precision highp float;
in vec4 vGlow;
uniform float strength;
uniform float cover; // how much of the light behind it a glow takes away, so that it stays orange over snow
layout(location = 0) out vec4 glFragColor;
void main(void) {
	// the heart of a light is brighter than white and glows, see bloom in graphics.ts
	glFragColor = vec4(vGlow.rgb * vGlow.a * strength * (1.0 + 1.5 * vGlow.a), min(1.0, vGlow.a * strength * cover));
}
//@ sultanRain.vert
precision highp float;
in vec3 position; // side of the streak, place along it, height
in vec2 uv; // place in the box
uniform mat4 viewProjection;
uniform vec3 eye;
uniform vec2 focus;
uniform float span;
uniform float time;
uniform sampler2D valleys; // its green is the height of the land
uniform vec2 half_;
out vec2 vFall;
out vec2 vPlace;

uniform vec4 cells[5];
// how hard it rains (x) and snows (y) at a place
vec2 scShower(vec2 p, float ragged) {
	vec2 fall = vec2(0.0);
	for (int i = 0; i < 5; i++) {
		vec4 cell = cells[i];
		if (cell.w == 0.0) continue;
		float here = abs(cell.w) * (1.0 - smoothstep(0.45, 1.0, length(p - cell.xy) / max(cell.z, 1.0) + (ragged - 0.5) * 0.5));
		if (cell.w < 0.0) fall.y = max(fall.y, here);
		else fall.x = max(fall.x, here);
	}
	return fall;
}
void main(void) {
	// the box travels with the camera, but every drop keeps its place in the world
	vec2 ground = focus + span * (fract(uv - focus / span) - 0.5);
	vec2 fall = scShower(ground, 0.5);
	float snow = step(fall.x, fall.y);
	float tall = span * 0.32;
	float rate = mix(1.5, 0.16, snow) * (0.85 + 0.3 * uv.x);
	float fallen = fract(position.z - time * rate);
	// flakes come down to the ground and lie there for a moment before they are gone
	float drop = mix(fallen, max(0.0, fallen - 0.05) / 0.95, snow);
	float land = 18.0 + 400.0 * textureLod(valleys, clamp(ground / half_ * 0.5 + 0.5, 0.0, 1.0), 0.0).g;
	float gust = 0.5 + 0.5 * sin(time * 0.55 + ground.x / 900.0) * sin(time * 0.23 + ground.y / 700.0);
	vec3 wind = normalize(mix(vec3(-0.16 - 0.30 * gust, 1.0, -0.08 - 0.12 * gust), vec3(-0.06 - 0.16 * gust, 1.0, -0.04 - 0.06 * gust), snow));
	vec3 p = vec3(ground.x, land, ground.y) + wind * drop * tall;
	p.xz += snow * smoothstep(0.0, 0.05, drop) * span * 0.006 * vec2(sin(time * 1.1 + uv.x * 40.0), cos(time * 0.9 + uv.y * 40.0));
	vec3 side = normalize(cross(wind, eye - p));
	float size = span * (0.8 + 0.4 * uv.y);
	p += wind * position.y * size * mix(0.010 + 0.016 * fall.x * fract(uv.x * 7.0), 0.0022 + 0.0016 * fract(uv.x * 7.0), snow) + side * position.x * size * mix(0.00026, 0.0011 + 0.0008 * fract(uv.x * 7.0), snow);
	vec2 edge = abs(ground - focus) / span * 2.0;
	vFall = max(fall.x, fall.y) * (1.0 - smoothstep(0.8, 1.0, max(edge.x, edge.y))) * mix(smoothstep(0.0, 0.08, drop), smoothstep(0.0, 0.035, fallen), snow) * (1.0 - smoothstep(0.85, 1.0, drop)) * vec2(1.0 - snow, snow);
	vPlace = vec2(position.x, position.y * 2.0 - 1.0);
	gl_Position = viewProjection * vec4(p, 1.0);
	if (vFall.x + vFall.y < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
//@ sultanRain.frag
precision highp float;
in vec2 vFall;
in vec2 vPlace;
uniform float strength;
layout(location = 0) out vec4 glFragColor;
void main(void) {
	float flake = 1.0 - smoothstep(0.5, 1.0, length(vPlace));
	float streak = (0.35 - 0.35 * vPlace.y) * 0.9;
	glFragColor = vec4(mix(vec3(0.74, 0.82, 0.90), vec3(0.95, 0.97, 1.0), step(vFall.x, vFall.y)), (vFall.x * streak + vFall.y * flake * 0.85) * strength);
}
//@ sultanSea.vert
precision highp float;
in vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
uniform sampler2D coast;
uniform vec2 halfSize;
uniform float time;
uniform float lifted; // 0 is a flat sea, 1 the full swell
out vec3 vWorld;
out vec4 vScreen;

uniform highp sampler2DArray waves;
vec2 seaTurned(vec2 p, vec2 turn) {
	return vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y);
}

float seaSwell(vec2 p, float size, vec2 turn, float loop) {
	vec2 q = seaTurned(p, turn) / size;
	float f = fract(time / loop) * 64.0, a = floor(f);
	// a coarse copy: the corners of the surface lie too far apart for small waves
	float h = mix(textureLod(waves, vec3(q, a), 1.6).z, textureLod(waves, vec3(q, mod(a + 1.0, 64.0)), 1.6).z, f - a);
	return (h - 0.5) * 8.0;
}
// how far the surface stands above the flat sea; shore in atlas pixels
float seaLift(vec2 p, vec2 halfSize, float shore) {
	vec2 inside = halfSize - abs(p);
	float open = smoothstep(7.0, 32.0, shore) * smoothstep(0.0, 500.0, min(inside.x, inside.y));
	return open > 0.0 ? open * (5.5 + 3.6 * seaSwell(p, 2300.0, vec2(0.921, 0.39), 30.0)) : 0.0;
}
void main(void) {
	vec4 p = world * vec4(position, 1.0);
	if (lifted > 0.0) {
		float shore = (texture(coast, clamp(p.xz / halfSize * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
		p.y += lifted * seaLift(p.xz, halfSize, shore);
	}
	vWorld = p.xyz;
	gl_Position = viewProjection * p;
	vScreen = gl_Position;
}
//@ sultanSea.frag
precision highp float;
in vec3 vWorld;
in vec4 vScreen;
uniform sampler2D mirror; // ships and shores upside down, see reflections.ts
uniform float mirrored; // how strongly they show
uniform sampler2D coast;
uniform sampler2D shade;
uniform sampler2D scRelief; // slope of the land to the east and north, and how rocky it is, and at sea, how steep the coast is
uniform sampler2D light; // how high the land rises towards the morning and the evening sun, and how deep a place lies
uniform highp sampler2DArray scTiles; // see ground.ts
uniform vec4 low; // the low sun: how strong its shadows are and how steeply it shines, in the morning and in the evening
uniform vec2 halfSize;
uniform vec3 eye;
uniform vec3 sun;
uniform vec3 sunColor;
uniform float beam; // how much of the light comes straight from the sun or moon
uniform vec4 scSun; // see cloudSun in sun.ts
uniform float time;
uniform float fine; // 0 leaves out the small waves
uniform sampler2D scClimate;
uniform vec4 scSeason; // spring, summer, autumn, snow
uniform vec2 ahead; // the way the player looks
#define scTime time
#define scHalf halfSize

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}

float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}


float scColumn(float x) {
	return clamp(x / 17900.0 + 0.5, 0.0, 1.0) * 8.0;
}

uniform vec4 cells[5];
// how hard it rains (x) and snows (y) at a place
vec2 scShower(vec2 p, float ragged) {
	vec2 fall = vec2(0.0);
	for (int i = 0; i < 5; i++) {
		vec4 cell = cells[i];
		if (cell.w == 0.0) continue;
		float here = abs(cell.w) * (1.0 - smoothstep(0.45, 1.0, length(p - cell.xy) / max(cell.z, 1.0) + (ragged - 0.5) * 0.5));
		if (cell.w < 0.0) fall.y = max(fall.y, here);
		else fall.x = max(fall.x, here);
	}
	return fall;
}
uniform sampler2D valleys;
uniform float haze[9]; // morning mist from west to east
uniform vec4 flash; // lightning: place and brightness
uniform vec4 moon; // where it stands and how bright it is
uniform vec2 night; // how dark it is, and the northern lights
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
// value noise with its slope, from the table, see scNoise: x = value, yz = gradient
vec3 noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
	vec4 h = texelFetch(scDice, ivec2(i) & 511, 0);
	float a = h.x, b = h.y, c = h.z, d = h.w;
	float k = a - b - c + d;
	return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * vec2(b - a + k * u.y, c - a + k * u.x));
}
float cloud(vec2 p) {
	return scGrit(p) * 0.55 + scGrit(p * 2.1 + 7.3) * 0.3 + scGrit(p * 4.3 + 3.1) * 0.15;
}

uniform highp sampler2DArray waves;
vec2 seaTurned(vec2 p, vec2 turn) {
	return vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y);
}

// size: width of the copy; turn: cosine and sine of the way it runs; loop: seconds until it repeats.
// dx and dy are the steps to the next pixel, given by hand so that it can be read inside a branch
vec4 seaWaves(vec2 p, vec2 dx, vec2 dy, float size, vec2 turn, float loop) {
	vec2 q = seaTurned(p, turn) / size, qx = seaTurned(dx, turn) / size, qy = seaTurned(dy, turn) / size;
	float f = fract(time / loop) * 64.0, a = floor(f);
	vec4 w = mix(textureGrad(waves, vec3(q, a), qx, qy), textureGrad(waves, vec3(q, mod(a + 1.0, 64.0)), qx, qy), f - a);
	w.xyz = (w.xyz - 0.5) * 8.0;
	return vec4(w.x * turn.x - w.y * turn.y, w.x * turn.y + w.y * turn.x, w.z, w.w);
}
vec4 seaLong(vec2 p, vec2 dx, vec2 dy) {
	return seaWaves(p, dx, dy, 2300.0, vec2(0.921, 0.39), 30.0);
}
// ice floes: how far a place lies from the nearest crack (x), and a number for the whole floe (y)
vec2 seaFloe(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	float first = 9.0, second = 9.0, own = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = vec2(float(x), float(y));
		float h = hash(i + c + 41.0);
		vec2 to = c + 0.12 + 0.76 * vec2(h, fract(h * 57.31)) - f;
		float d = dot(to, to);
		if (d < first) { second = first; first = d; own = fract(h * 91.7); }
		else second = min(second, d);
	}
	return vec2(sqrt(second) - sqrt(first), own);
}

layout(location = 0) out vec4 glFragColor;
void main(void) {
	vec2 p = vWorld.xz;
	float pixel = max(length(dFdx(p)), length(dFdy(p)));
	vec2 beyond = abs(p) - halfSize;
	float edge = max(beyond.x, beyond.y);
	float outside = length(max(beyond, 0.0)) + min(edge, 0.0);

	// atlas pixels to the shore; the border of the bake continues outwards
	float shore = (texture(coast, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
	float sea = smoothstep(-0.5, 2.0, shore);

	vec2 stepX = dFdx(p), stepY = dFdy(p);

	vec3 ground = texture(scRelief, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).rgb;
	// sand and rock are only seen near the shore
	#define BEACH (textureGrad(scTiles, vec3(p / 190.0, 2.0), stepX / 190.0, stepY / 190.0).rgb * 1.2)
	#define REEF (textureGrad(scTiles, vec3(p / 260.0, 6.0), stepX / 260.0, stepY / 260.0).rgb * 1.2)


	vec3 color = vec3(0.0);
	float cover = 0.0;
	bool raining = cells[0].w != 0.0 || cells[1].w != 0.0 || cells[2].w != 0.0 || cells[3].w != 0.0 || cells[4].w != 0.0;
	vec2 shower = raining ? scShower(p, scNoise(p / 420.0 + scTime * 0.02)) : vec2(0.0);
	vec3 toSun = normalize(-sun);
	if (sea > 0.0 && outside < 0.0) {
		// three copies of the simulated waves, each running a little off the wind; the small ones only where they can be seen.
		// long waves take longer to pass than short ones
		vec4 swell = seaLong(p, stepX, stepY);
		vec4 chop = pixel < 24.0 ? seaWaves(p + 370.0, stepX, stepY, 760.0, vec2(0.781, 0.625), 17.0) : vec4(0.0);
		vec4 ripple = fine > 0.5 && pixel < 9.0 ? seaWaves(p, stepX, stepY, 233.0, vec2(0.999, -0.050), 9.5) : vec4(0.0);
		// gusts roughen the water in wide patches and leave it smooth between them
		float gust = smoothstep(0.2, 0.8, noise(p / 1300.0 - time * vec2(0.030, 0.013)).x);
		float near = 1.0 - smoothstep(5.0, 13.0, pixel);
		// calmer from high up, where the waves would drown the lanes and names on the map
		float rough = (0.44 + 0.42 * gust + 0.6 * shower.x) * mix(1.0, 0.36, smoothstep(3.0, 14.0, pixel));
		vec2 slope = (swell.xy * 0.40 + chop.xy * 0.34 + ripple.xy * 0.26) * rough;
		vec3 normal = normalize(vec3(-slope.x * 0.32, 1.0, -slope.y * 0.32));
		vec3 view = normalize(eye - vWorld);

		// the body of the water: sides turned to the sun are bright, the others deep, and gusts darken it.
		// the painted sea still shows a little, and more of it near the shore
		float lit = (dot(normal, toSun) - toSun.y) * beam;
		float ink = 0.70 * smoothstep(6.0, 58.0, shore) + 0.08;
		vec3 body = mix(vec3(0.062, 0.205, 0.300), vec3(0.046, 0.158, 0.246), gust) * clamp(1.0 + lit * 2.6, 0.5, 1.7);
		color = body * ink + vec3(0.62, 0.82, 0.84) * max(lit, 0.0) * 0.45;
		cover = ink + max(-lit, 0.0) * 0.95 * (1.0 - ink);

		// clear water over the shallows: sand or rock shows through it, turns turquoise and is lost in the deep.
		// below a cliff the bottom falls away at once
		float cliff = smoothstep(0.25, 0.65, ground.b);
		float banks = (noise(p / 210.0 + 3.0).x - 0.5) * 7.0 + (noise(p / 640.0).x - 0.5) * 10.0;
		float depth = max(0.0, shore * (1.0 + 1.6 * cliff) + banks * smoothstep(2.0, 12.0, shore));
		float web = 1.0 - smoothstep(0.0, 0.5, abs(chop.z * 0.6 + ripple.z * 0.8));
		float shallow = (1.0 - smoothstep(10.0, 40.0, depth)) * mix(1.0, 0.92, smoothstep(2.0, 10.0, depth));
		if (shallow > 0.0) {
			vec3 bed = mix(BEACH, REEF * 0.62, max(cliff, smoothstep(0.62, 0.74, noise(p / 95.0 + 17.0).x) * 0.7));
			vec3 bottom = bed * exp(-depth * vec3(0.170, 0.055, 0.050)) + vec3(0.045, 0.235, 0.275) * (1.0 - exp(-depth * 0.105));
			color = mix(color, bottom, shallow);
			cover = mix(cover, 1.0, shallow);
		}
		// light shining through the thin tops of the waves, strongest when the sun stands behind them
		float crested = smoothstep(0.7, 3.0, swell.z * 0.75 + chop.z * 0.6) * rough;
		color += vec3(0.03, 0.17, 0.15) * crested * (0.55 + 0.75 * max(0.0, dot(normalize(view.xz + 0.0001), -normalize(toSun.xz))));

		// the sky in the water: the same clouds that shade the map, bent by the waves. Water mirrors little from above and
		// nearly everything at a flat angle; on the far sides of the waves the angle is flatter than on the near ones
		vec3 calm = normalize(vec3(-slope.x * 0.12, 1.0, -slope.y * 0.12));
		vec3 bounce = reflect(-view, calm);
		float graze = 1.0 - max(dot(view, calm), 0.0);
		float above = scClouds(p + bounce.xz / max(bounce.y, 0.2) * 2600.0, 0.0);
		vec3 sky = mix(vec3(0.26, 0.44, 0.62), vec3(0.64, 0.74, 0.80), smoothstep(0.1, 0.85, graze));
		sky = mix(sky, vec3(0.80, 0.88, 0.92), above * 0.8);
		float flatter = graze * graze;
		float shine = min(0.85, 0.05 + 0.07 * above + 0.95 * flatter * flatter);
		color = mix(color, sky, shine);
		cover = mix(cover, 1.0, shine);

		// ships and shores in the water, broken up by the waves
		if (mirrored > 0.0) {
			vec2 at = vScreen.xy / vScreen.w * 0.5 + 0.5 + slope * vec2(0.010, 0.016) * (2600.0 / max(vScreen.w, 900.0));
			vec4 image = texture(mirror, at);
			float shown = image.a * mirrored * (0.5 + 0.3 * graze);
			color = mix(color, image.rgb * vec3(0.80, 0.92, 0.96), shown);
			cover = mix(cover, 1.0, shown);
		}

		// sun glints: a soft sheen, broken into sparkles by the small waves
		// glints need the sun ahead of the camera although the land may be lit from behind it
		vec2 before = ahead * (abs(dot(toSun.xz, ahead)) * 1.6 + 0.1), beside = vec2(ahead.y, -ahead.x);
		vec2 along = before + beside * dot(toSun.xz, beside);
		vec3 toGlint = normalize(vec3(along.x, toSun.y, along.y));
		float facing = clamp(dot(normal, normalize(toGlint + view)), 0.05, 1.0);
		float off = 1.0 / (facing * facing) - 1.0; // how far the wave is turned away from the glint
		// waves too small to see still scatter the light: far away the sparkles melt into one soft road
		float wide = mix(0.0045, 0.024, smoothstep(1.0, 10.0, pixel));
		// none over the shallows, where they look like foam
		float offshore = smoothstep(26.0, 60.0, shore);
		// from high up sparkles would compete with the army counters
		color += sunColor * (exp(-off / 0.05) * 0.07 + exp(-off / wide) * 0.26 * (0.35 + 0.65 * gust) * near) * offshore;

		// no foam along the coasts: the water stays clear up to the beach
		float ragged = clamp(0.5 + chop.z * 0.16 + ripple.z * 0.14, 0.0, 1.0);
		// white horses: where the simulated crests break, a few in gusts and many under a storm. The foam stays behind them
		float blown = max(gust * 0.35, shower.x);
		float broken = max(swell.w, chop.w * 0.85) * (0.2 + 1.4 * blown) + (ragged - 0.5) * 0.25;
		float foam = smoothstep(0.28, 0.85, broken) * (0.45 + 0.35 * web) * smoothstep(28.0, 55.0, shore) * near;
		foam *= 1.0 - smoothstep(25.0, 70.0, pixel);
		foam = clamp(foam, 0.0, 0.85);
		color = mix(color, vec3(0.93, 0.97, 0.94), foam);
		cover = mix(cover, 1.0, foam);

		// in the depth of winter the sea freezes: a solid sheet along the shores, floes with open leads between them further out.
		// It comes and goes with the snow, so it breaks up as the days grow warmer
		float cold = texture(scClimate, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).b * smoothstep(0.15, 0.85, scSeason.w);
		float iced = 0.0;
		if (cold > 0.02) {
			vec2 bent = p + (vec2(noise(p / 640.0).x, noise(p / 640.0 + 31.0).x) - 0.5) * 760.0 + (vec2(noise(p / 150.0).x, noise(p / 150.0 + 31.0).x) - 0.5) * 150.0 + (vec2(noise(p / 38.0).x, noise(p / 38.0 + 13.0).x) - 0.5) * 34.0;
			float far = smoothstep(14.0, 85.0, shore + (noise(p / 380.0).x - 0.5) * 60.0);
			float firm = clamp(cold * 1.45 - far * 0.40, 0.0, 1.0);
			// wind and currents break the sheet up in some stretches and leave it whole in others
			float loose = smoothstep(0.46, 0.74, noise(p / 1500.0 + 5.0).x * 0.65 + noise(p / 520.0 + 9.0).x * 0.35 + (1.0 - firm) * 0.42) * far;
			vec2 sheet = seaFloe(bent / 1500.0);
			vec2 floe = seaFloe(bent / 290.0 + 7.0);
			// a few long leads between the sheets, and many short ones where the ice is loose
			float wide = noise(p / 460.0 + 21.0).x;
			float lead = (0.010 + 0.075 * wide * wide + 0.10 * (1.0 - firm)) * far;
			float gap = loose * (0.05 + 0.40 * (1.0 - firm) + 0.16 * wide);
			float soft = max(0.05, pixel / 290.0);
			float ice = smoothstep(lead - pixel / 1500.0, lead + 0.006 + pixel / 1500.0, sheet.x);
			ice *= mix(1.0, smoothstep(gap - soft, gap + soft, floe.x), smoothstep(0.02, 0.2, loose));
			ice *= smoothstep(-0.05, 0.05, firm * 1.35 - floe.y * mix(0.25, 1.05, loose));
			// hairline cracks, seen from close by
			float crack = 0.0;
			if (pixel < 4.0) crack = (1.0 - smoothstep(0.004, 0.014 + pixel / 180.0, seaFloe(bent / 170.0 + 3.0).x)) * smoothstep(0.42, 0.62, noise(p / 210.0 + 2.0).x) * (1.0 - smoothstep(2.0, 4.0, pixel));
			// snow drifts in long streaks along the wind and leaves blue ice bare here and there
			vec2 blow = vec2(p.x * 0.92 + p.y * 0.39, p.y * 0.92 - p.x * 0.39);
			float drifts = noise(blow / vec2(620.0, 190.0)).x * 0.50 + noise(blow / vec2(210.0, 62.0)).x * 0.32 + scGrit(blow / vec2(58.0, 17.0)) * 0.18 * (1.0 - smoothstep(6.0, 16.0, pixel)) + 0.09 * smoothstep(6.0, 16.0, pixel);
			vec3 frozen = mix(vec3(0.47, 0.63, 0.71), vec3(0.79, 0.85, 0.90), smoothstep(0.22, 0.56, drifts + firm * 0.06));
			frozen *= 0.95 + 0.09 * mix(sheet.y, floe.y, loose) + 0.12 * (drifts - 0.5);
			frozen = mix(frozen, vec3(0.34, 0.51, 0.60), crack * 0.6);
			// a raised rim where the ice grinds together
			frozen += 0.07 * loose * (1.0 - smoothstep(0.0, 0.10, floe.x - gap)) * (1.0 - smoothstep(4.0, 12.0, pixel));
			frozen += sunColor * 0.10 * pow(max(0.0, 1.0 - view.y), 2.0) * (1.0 - drifts);
			// new ice darkens the open water
			color = mix(color, vec3(0.16, 0.30, 0.38), 0.35 * firm);
			cover = mix(cover, 1.0, 0.35 * firm);
			color = mix(color, frozen, ice * 0.96);
			cover = mix(cover, 1.0, ice * 0.96);
			iced = ice;
		}

		// the moon's road over the water
		if (moon.w > 0.0) {
			vec3 bent = normalize(vec3(-slope.x * 0.20, 1.0, -slope.y * 0.34));
			float road = max(dot(bent, normalize(normalize(moon.xyz) + view)), 0.0);
			color += vec3(0.80, 0.90, 1.0) * moon.w * (pow(road, 70.0) * 0.16 + pow(road, 420.0) * 0.75 * mix(0.45, 1.0, near)) * (1.0 - 0.88 * iced);
		}
		if (night.x > 0.02) {
			// stars in the calm stretches between the gusts. Each trembles on the waves and hides behind the clouds
			vec3 deep = reflect(-view, vec3(0.0, 1.0, 0.0));
			vec2 dome = deep.xz / (deep.y + 0.35) * 34.0 + slope * 0.22;
			vec2 cell = floor(dome);
			float own = hash(cell + 11.0);
			vec2 off = fract(dome) - 0.2 - 0.6 * vec2(hash(cell + 3.0), hash(cell + 27.0));
			float star = step(0.62, own) * exp(-dot(off, off) * mix(900.0, 260.0, own * own)) * (0.65 + 0.35 * sin(time * (2.0 + 3.0 * own) + own * 40.0));
			color += mix(vec3(1.0, 0.90, 0.76), vec3(0.78, 0.88, 1.0), fract(own * 17.0)) * star * night.x * (1.0 - 0.75 * gust) * (1.0 - above) * (1.0 - 0.6 * moon.w) * (1.0 - iced) * 1.7;
			// the northern lights on the water below them
			float shimmer = scNoise(vec2(p.x / 300.0 + slope.x * 2.0, p.y / 1500.0 - time * 0.05));
			color += vec3(0.10, 0.62, 0.34) * night.y * smoothstep(0.35, 0.95, p.y / halfSize.y) * (0.25 + 0.75 * shimmer * shimmer) * 0.55;
		}
		color *= sea;
		cover *= sea;
	}

	// the seasons wash over the land, thin enough for realm colours and borders to read through
	float land = (1.0 - sea) * step(outside, 0.0);
	if (land > 0.0) {
		float meadow = scNoise(p / 260.0) * 0.6 + scNoise(p / 70.0) * 0.4;
		vec4 wash = vec4(0.0);
		float snowy = scSnow(p);
		// the ground itself changes with the seasons, see ground.ts; this only carries a little of it over the realm colours
		wash += vec4(0.40, 0.62, 0.16, 1.0) * scSeason.x * 0.10 * meadow;
		wash += vec4(0.80, 0.66, 0.28, 1.0) * scSeason.y * 0.13 * meadow;
		wash += vec4(0.74, 0.38, 0.10, 1.0) * scSeason.z * 0.24 * meadow;
		wash = mix(wash, vec4(0.88, 0.92, 0.97, 1.0), snowy * mix(0.03, 0.24, smoothstep(5.0, 16.0, pixel)));

		// where the land meets the sea: sand as light as the bed of the shallows, or bare rock. A darker wet edge would run round every
		// coast like a drawn line
		float steepCoast = smoothstep(0.22, 0.5, ground.b);
		// the noise moves it by 4.1 at most: from 9.3 inland on there is none
		float inland = -shore;
		if (inland < 9.5) inland += (scNoise(p / 48.0) - 0.5) * 3.2 + (scNoise(p / 330.0) - 0.5) * 5.0;
		// always sand at the water's edge, or the grass below would show as a line along it
		float edgeSand = smoothstep(-1.8, -0.6, shore);
		float strand = max(1.0 - smoothstep(2.6, 5.2, inland), edgeSand);
		if (strand > 0.0) {
			vec3 rim = mix(BEACH, REEF * 0.8, steepCoast);
			rim *= 1.0 - 0.34 * scWet(p);
			rim = mix(rim, vec3(0.86, 0.90, 0.95), snowy * (0.92 - 0.25 * edgeSand));
			wash = mix(wash, vec4(rim, 1.0), strand * max(mix(0.94, 0.85, steepCoast), edgeSand));
		}
		// light and shade of hills and valleys, over the realm colours so that they read on every map
		vec2 rise = (ground.rg * 255.0 - 128.0) / 127.0 * 1.2;
		float lit = dot(normalize(vec3(-rise.x * 1.7, 1.0, -rise.y * 1.7)), toSun) - toSun.y;
		lit *= beam;
		float dark = 0.58 * (1.0 - exp(min(lit, 0.0) * 2.7));
		float bright = clamp(lit * 0.55, 0.0, 0.26);
		// ridges throw long shadows while the sun is low, and hollows see less of the sky
		vec3 around = texture(light, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).rgb;
		vec2 hidden = smoothstep(low.zw - 0.03, low.zw + 0.09, around.rg * 0.8) * low.xy;
		float gloom = max(hidden.x, hidden.y);
		dark = 1.0 - (1.0 - dark) * (1.0 - gloom * 0.46) * (1.0 - around.b * 0.30);
		bright *= 1.0 - gloom;
		// all land rises from the water, so its shading would outline the coasts too; only cliffs keep it
		float inner = max(smoothstep(2.0, 14.0, -shore), steepCoast);
		dark *= mix(0.2, 1.0, inner);
		bright *= inner;
		wash.rgb = wash.rgb * (1.0 - dark) + vec3(0.02, 0.02, 0.05) * dark;
		wash.a += dark * (1.0 - wash.a);
		// sunlight adds to the colours below it instead of veiling them
		wash.rgb = wash.rgb * (1.0 + bright * 0.7) + vec3(0.62, 0.56, 0.36) * bright;
		wash.a += bright * 0.35 * (1.0 - wash.a);
		wash *= land;
		// land and sea share the pixels at the water's edge, so their parts add up and leave no gap
		color += wash.rgb;
		cover = min(1.0, cover + wash.a);
	}

	// clouds pass between the sun and the map
	// thicker ones where it rains or snows
	float overcast = max(scCloud(p), max(shower.x, shower.y * 0.6) * scSun.z) * mix(0.30, 0.28, sea);
	color *= 1.0 - overcast;
	cover += overcast * (1.0 - cover);

	// a shower darkens the ground and hangs a grey veil over it; snow brightens it
	float wet = shower.x * 0.22;
	color *= 1.0 - wet;
	cover += wet * (1.0 - cover);
	float drape = max(shower.x * 0.16, shower.y * 0.30);
	color = mix(color, mix(vec3(0.40, 0.47, 0.54), vec3(0.86, 0.89, 0.94), shower.y / max(shower.x + shower.y, 0.001)), drape);
	cover = mix(cover, 1.0, drape);

	// mist lies in the valleys until the sun has climbed
	float column = scColumn(p.x);
	int west = int(min(column, 7.0));
	float misty = mix(haze[west], haze[west + 1], column - float(west));
	if (misty > 0.0 && land > 0.0 && shore < 0.0) {
		float hollow = texture(valleys, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).r;
		float drifting = scNoise(p / 520.0 + scTime * vec2(-0.025, 0.012)) * 0.6 + scNoise(p / 190.0 - scTime * vec2(0.03, 0.01)) * 0.4;
		float fog = misty * land * hollow * smoothstep(-0.15, 1.15, hollow * 0.5 + drifting * 0.9) * smoothstep(0.0, 9.0, -shore) * 0.22; // the rest of it hangs in the air, see air.ts
		color = mix(color, vec3(0.86, 0.88, 0.90), fog);
		cover = mix(cover, 1.0, fog);
	}

	// ground shaded by the scenery on it
	float blocked = texture(shade, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).r * 0.62;
	color *= 1.0 - blocked;
	cover += blocked * (1.0 - cover);

	// lightning throws its light on the water around it
	if (flash.w > 0.0) color += vec3(0.20, 0.25, 0.34) * flash.w * exp(-dot(p - flash.xy, p - flash.xy) / 810000.0);

	// the world fades into sea mist where the atlas ends, and the mist into deep water
	if (outside > -1000.0) {
		float drift = cloud(p / 1500.0 + vec2(time * 0.012, -time * 0.007));
		float wisps = cloud(p / 620.0 + vec2(-time * 0.02, time * 0.011) + drift);
		float mist = smoothstep(-620.0, -40.0, outside + (wisps - 0.5) * 620.0);
		mist = max(mist, smoothstep(-160.0, -10.0, outside));
		vec3 haze = mix(vec3(0.40, 0.47, 0.54), vec3(0.68, 0.70, 0.72), smoothstep(0.25, 0.75, wisps));
		vec3 deep = vec3(0.10, 0.165, 0.225) + 0.05 * (drift - 0.5);
		vec3 far = mix(haze, deep, smoothstep(100.0, 4200.0, outside + (drift - 0.5) * 2200.0));
		color = mix(color, far, mist);
		cover = mix(cover, 1.0, mist);
	}

	glFragColor = vec4(color, cover);
}
//@ sultanFall.vert
precision highp float;
in vec3 position;
in vec2 uv;
in vec4 color;
uniform mat4 viewProjection;
out vec2 vUv;
out vec4 vWhat;
void main(void) {
	vUv = uv;
	vWhat = color;
	gl_Position = viewProjection * vec4(position, 1.0);
}
//@ sultanFall.frag
precision highp float;
in vec2 vUv; // across -1..1, and the way the water has come
in vec4 vWhat; // 1 falling, 0 in its bed, -1 the foam below, then fading
uniform float time;
uniform float frozen;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	float flow = time * (1.0 - 0.9 * frozen);
	if (vWhat.x < -0.5) {
		float r = length(vUv);
		float rings = noise(vec2(r * 6.0 - flow * 1.6, atan(vUv.y, vUv.x) * 3.0)) * 0.6 + noise(vUv * 9.0 + flow * 0.4) * 0.4;
		glFragColor = vec4(vec3(0.93, 0.97, 0.98), (1.0 - smoothstep(0.25, 1.0, r)) * smoothstep(0.25, 0.7, rings + 0.35 * (1.0 - r)) * 0.85);
		return;
	}
	float falling = vWhat.x;
	float speed = mix(9.0, 34.0, falling);
	float threads = noise(vec2(vUv.x * 5.0, (vUv.y - flow * speed) / mix(7.0, 15.0, falling))) * 0.55 + noise(vec2(vUv.x * 12.0 + 4.0, (vUv.y - flow * speed * 1.2) / 6.0)) * 0.45;
	vec3 color = mix(vec3(0.20, 0.42, 0.49), vec3(0.90, 0.96, 0.98), smoothstep(0.25, 0.75, threads + falling * 0.28));
	color = mix(color, vec3(0.74, 0.86, 0.93) * (0.85 + 0.2 * threads), frozen * 0.8);
	float edge = 1.0 - smoothstep(0.55, 1.0, abs(vUv.x) + (threads - 0.5) * 0.5);
	glFragColor = vec4(color, edge * vWhat.w * mix(0.85, 0.72 + 0.28 * threads, falling));
}
//@ sultanCountry.vert
precision highp float;
in vec3 position;
in vec4 color; // kind, a number of its own, and the size of a field or the way to the side of a road
in vec2 uv;
uniform mat4 viewProjection;
uniform float widen;
out vec4 vWhat;
out vec2 vUv;
out vec2 vPlace;
void main(void) {
	vWhat = color;
	vUv = uv;
	vec3 p = position;
	if (color.x > 10.5) p.xz += color.zw * widen;
	vPlace = p.xz;
	gl_Position = viewProjection * vec4(p, 1.0);
}
//@ sultanCountry.frag
precision highp float;
in vec4 vWhat;
in vec2 vUv;
in vec2 vPlace;
uniform vec4 season; // spring, summer, autumn, winter
#define scSeason season
uniform float time;
uniform float shown; // how strongly the fields cover the realm's colour
uniform float fine;
uniform float scStep;
uniform vec2 halfSize;
uniform sampler2D scClimate;
#define scTime time
#define scHalf halfSize
uniform vec4 scSun;
uniform vec4 burnt[8];

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}


uniform highp sampler2DArray scTiles; // rgb and height
uniform sampler2D scCover; // woodland floor, marsh, dry soil
uniform sampler2D scRelief; // slope to the east and north, and how rocky the land is
uniform sampler2D scTrodden; // yards and footpaths, see hamlets.blood
// a material close up, and a wide turned copy of it that hides the repeats and still shows from higher up
vec4 sgTile(float layer, float size, vec2 p, vec2 dx, vec2 dy, float wide, float fine) {
	vec4 near = textureGrad(scTiles, vec3(p / size, layer), dx / size, dy / size);
	if (fine < 0.5) return near;
	mat2 turned = mat2(0.829, 0.559, -0.559, 0.829);
	float large = size * 3.3;
	vec4 far = textureGrad(scTiles, vec3(turned * p / large + 0.37, layer), turned * dx / large, turned * dy / large);
	return mix(near, far, wide);
}
// one material over another: the higher grains of both show first along the seam
vec4 sgOver(vec4 low, vec4 high, float share) {
	float at = share * 2.0 - 1.0 + (high.a - low.a) * 0.9 * (1.0 - abs(share * 2.0 - 1.0));
	return mix(low, high, smoothstep(-0.3, 0.3, at));
}
// the great landscapes, as in game/lands.blood: sands, dry grassland and moors, 0..1 each
vec3 scLands(vec2 p) {
	if (p.y > -1650.0 && p.y < 3030.0) return vec3(0.0); // none of them reaches so far
	float south = smoothstep(0.0, 1.0, (-p.y - 2300.0 + 380.0 * sin(p.x / 900.0) + 260.0 * sin(p.x / 370.0 + p.y / 500.0)) / 1500.0);
	float west = smoothstep(0.0, 1.0, (600.0 - p.x) / 900.0);
	float north = smoothstep(0.0, 1.0, (p.y - 3700.0 + 420.0 * sin(p.x / 800.0) + 240.0 * sin(p.x / 310.0 - p.y / 420.0)) / 1500.0);
	return vec3(south * west, south * (1.0 - west), north);
}
// the backs of the dunes: light on the side of the wind, shade below the crest, fine ripples close up
float scDunes(vec2 p, float pixel) {
	float along = dot(p, vec2(0.36, 0.93)) / 105.0 + scNoise(p / 330.0) * 3.4 + scNoise(p / 95.0 + 7.0) * 0.5;
	float at = fract(along), high = smoothstep(0.30, 0.62, scNoise(p / 540.0 + 31.0));
	float lee = smoothstep(0.66, 0.76, at) * (1.0 - smoothstep(0.88, 1.0, at));
	float ripple = sin(dot(p, vec2(0.52, 1.0)) * 1.15 + along * 9.0) * (1.0 - smoothstep(0.35, 1.1, pixel));
	return 1.0 + high * (0.16 * smoothstep(0.0, 0.6, at) * (1.0 - lee) - 0.34 * lee) + 0.045 * ripple;
}
vec4 scGround(vec2 p, vec2 halfSize, vec4 season, float fine) {
	vec2 at = clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999);
	vec3 cover = texture(scCover, at).rgb;
	vec3 land = texture(scRelief, at).rgb;
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	// close up only a hint of the wide copy, or its blades would be giants beside the houses
	float wide = mix(0.10, 0.74, smoothstep(0.55, 3.5, pixel));
	float steep = length((land.rg * 255.0 - 128.0) / 127.0 * 1.2);
	float big = scNoise(p / 1150.0) * 0.6 + scNoise(p / 430.0 + 5.0) * 0.4;
	float mid = scNoise(p / 150.0 + 9.0) * 0.6 + scNoise(p / 52.0) * 0.4;

	vec3 lands = scLands(p);
	float dry = cover.b + season.y * 0.12 + (big - 0.5) * 0.35 + lands.x * 0.80 + lands.y * 0.34 - lands.z * 0.12;
	float steppe = smoothstep(0.22, 0.62, dry + (mid - 0.5) * 0.45);
	float sand = smoothstep(0.80, 1.05, dry + (mid - 0.5) * 0.3 - lands.y * 0.22);
	float soil = smoothstep(0.60, 0.80, mid * 0.62 + big * 0.28 + steep * 0.42) * 0.85;
	float worn = texture(scTrodden, at).r;
	if (worn > 0.02) soil = max(soil, smoothstep(0.18, 0.62, worn + (scGrit(p / 17.0) - 0.5) * 0.35));
	float leaf = smoothstep(0.30, 0.72, cover.r * (1.0 - 0.7 * lands.x) + (mid - 0.5) * 0.35);
	float wet = smoothstep(0.32, 0.70, cover.g + (mid - 0.5) * 0.3 + lands.z * (0.20 * big - 0.06));
	float stone = smoothstep(0.38, 0.72, land.b * (0.42 + steep * 1.1) + smoothstep(0.45, 0.95, steep) * 0.8 + (mid - 0.5) * 0.4 + lands.z * 0.13);

	vec4 g = sgTile(0.0, 118.0, p, dx, dy, wide, fine);
	// the seasons in the grass
	vec3 turn = vec3(0.97, 1.07, 0.92) + season.x * vec3(0.00, 0.20, -0.08) + season.y * vec3(0.34, 0.14, -0.04) + season.z * vec3(0.44, -0.02, -0.16) + season.w * vec3(0.16, 0.02, 0.10);
	g.rgb *= turn * mix(vec3(0.88, 0.96, 0.90), vec3(1.20, 1.10, 0.98), big * 0.6 + mid * 0.4);
	// clover, moss and lush hollows keep the green from being one colour
	float lush = scNoise(p / 210.0 + 61.0);
	g.rgb *= mix(vec3(0.99, 1.01, 0.95), vec3(0.88, 1.03, 0.96), smoothstep(0.20, 0.80, lush));
	// heather on the moors: brown most of the year, purple when summer ends
	float heath = lands.z > 0.0 ? lands.z * smoothstep(0.42, 0.58, scNoise(p / 260.0 + 17.0) * 0.6 + scNoise(p / 83.0) * 0.4) : 0.0;
	if (heath > 0.0) g.rgb = mix(g.rgb, dot(g.rgb, vec3(0.4, 0.5, 0.1)) * mix(vec3(1.30, 1.06, 0.84), vec3(1.46, 0.98, 1.24), max(season.y, season.z * 0.8)), heath * 0.72);
	if (steppe > 0.01) {
		vec4 dryGrass = sgTile(1.0, 130.0, p, dx, dy, wide, fine);
		dryGrass.rgb *= mix(vec3(1.0), turn, 0.55) * mix(vec3(1.0), vec3(1.16, 1.04, 0.80), lands.y);
		g = sgOver(g, dryGrass, steppe);
	}
	if (soil > 0.01) g = sgOver(g, sgTile(5.0, 96.0, p, dx, dy, wide, fine), soil);
	if (sand > 0.01) {
		vec4 sands = sgTile(2.0, 190.0, p, dx, dy, wide * 0.6, fine);
		if (lands.x > 0.05) sands.rgb *= mix(vec3(1.0), vec3(1.10, 1.0, 0.86) * scDunes(p, pixel), lands.x);
		g = sgOver(g, sands, sand);
	}
	if (leaf > 0.01) {
		vec4 floor_ = sgTile(3.0, 88.0, p, dx, dy, wide * 0.7, fine);
		floor_.rgb *= vec3(1.0) + season.z * vec3(0.30, 0.06, -0.15) + season.x * vec3(-0.06, 0.08, 0.0);
		g = sgOver(g, floor_, leaf);
	}
	if (wet > 0.01) g = sgOver(g, sgTile(4.0, 104.0, p, dx, dy, wide * 0.6, fine), wet);
	if (stone > 0.01) g = sgOver(g, sgTile(6.0, 260.0, p, dx, dy, wide * 0.7, fine), stone);
	g.rgb *= 0.86 + 0.28 * big;
	// the gaps between blades and clods lie in the dark
	g.rgb *= mix(1.0, 0.80 + 0.62 * smoothstep(0.12, 0.80, g.a), 1.0 - smoothstep(0.8, 4.0, pixel));
	return g;
}

// height of the drifts: long backs across the land, crests on them and ripples close up
float ssDrift(vec2 p, float close) {
	vec2 b = vec2(p.x * 0.92 + p.y * 0.39, p.y * 0.92 - p.x * 0.39);
	b.y += (scNoise(b / vec2(260.0, 180.0)) - 0.5) * 80.0;
	// rounded on the windward side; crests only in some stretches, or they would look like contour lines
	float crest = scNoise(b / vec2(210.0, 78.0));
	float sharp = 1.0 - abs(scNoise(b / vec2(150.0, 47.0) + 21.0) * 2.0 - 1.0);
	float h = scNoise(b / vec2(560.0, 250.0) + 4.0) * 24.0 + crest * 9.0 + sharp * sharp * 3.6 * smoothstep(0.45, 0.75, scNoise(p / 410.0 + 13.0));
	if (close > 0.0) {
		float ripple = 1.0 - abs(scGrit(b / vec2(66.0, 15.0) + 9.0) * 2.0 - 1.0);
		h += ripple * 0.9 * close;
	}
	return h;
}
vec3 scSnowfield(vec2 p, float fine, inout float snow) {
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	float close = 1.0 - smoothstep(1.6, 5.0, pixel);
	float wide = mix(0.15, 0.6, smoothstep(0.55, 3.5, pixel));
	vec4 photo = sgTile(7.0, 430.0, p, dx, dy, wide, fine);
	vec3 grain = photo.rgb / vec3(0.675, 0.690, 0.729);
	float step_ = max(2.0, pixel);
	float h = ssDrift(p, close);
	vec3 n = normalize(vec3(h - ssDrift(p + vec2(step_, 0.0), close), step_, h - ssDrift(p + vec2(0.0, step_), close)));
	// the low sun gilds one side of a drift, the other one only sees the blue sky
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	float lit = (dot(n, toSun) - toSun.y) * scSun.z + (n.z * -0.18 - n.x * 0.08) * (1.0 - 0.6 * scSun.z);
	vec3 color = mix(vec3(0.58, 0.665, 0.785), vec3(0.835, 0.87, 0.915), smoothstep(-0.32, 0.03, lit));
	color = mix(color, vec3(1.0, 0.985, 0.95), smoothstep(0.0, 0.24, lit));
	color *= mix(vec3(1.0), grain, 0.20);
	// swept bare between the drifts, where stubble and earth look out
	float swept = scNoise(p / 330.0 + 3.0) * 0.5 + scNoise(p / 88.0) * 0.3 + (1.0 - h / 34.0) * 0.32 + (1.0 - grain.g) * 0.16;
	snow *= 1.0 - 0.75 * smoothstep(0.74, 0.96, swept + (1.0 - snow) * 0.25);
	// crystals glitter in the sun
	float glint = step(0.988, scHash(floor(p / 1.3))) * (1.0 - smoothstep(0.5, 1.3, pixel)) * step(0.0, lit);
	return color + glint * 0.35 * scSun.z;
}
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the colour of a crop on this day; between the seasons it is plain green
vec3 crop(vec3 spring, vec3 summer, vec3 autumn, vec3 winter) {
	vec3 green = vec3(0.45, 0.54, 0.22);
	return (green * 0.08 + spring * season.x + summer * season.y + autumn * season.z + winter * season.w) / (0.08 + season.x + season.y + season.z + season.w);
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	float pixel = max(length(dFdx(vPlace)), length(dFdy(vPlace)));
	float rough = noise(vPlace / 34.0) * 0.6 + noise(vPlace / 9.0) * 0.4;
	float kind = floor(vWhat.x + 0.5);
	vec3 color;
	float alpha;
	// the bare land here, and the grain of its soil and grass around 1, read before any branch
	// rivers and roads show none of it; the kind is the same all over a triangle
	vec3 land = vec3(0.0);
	if (kind < 9.5) land = scGround(vPlace, halfSize, season, fine).rgb * 1.23;
	vec3 soil = texture(scTiles, vec3(vPlace / 62.0, 5.0)).rgb;
	vec3 blades = texture(scTiles, vec3(vPlace.yx / 58.0, 0.0)).rgb;
	float clods = dot(soil, vec3(0.333)) / 0.376;
	float tufts = dot(blades, vec3(0.333)) / 0.288;
	float snow = scSnow(vPlace), wet = scWet(vPlace) * (1.0 - snow);
	float trodden = snow;
	vec3 snowy = snow > 0.0 ? scSnowfield(vPlace, fine, snow) : vec3(0.0);
	if (kind > 9.5) snow = trodden;
	float lies = 0.94; // how much of the snow stays
	if (kind < 9.5) {
		vec2 size = vWhat.zw;
		vec2 at = vUv * size;
		// nobody ploughs a straight line: the sides and the furrows bend
		vec2 sway = vec2(scNoise(vPlace / 95.0 + 3.0), scNoise(vPlace / 95.0 + 17.0)) - 0.5;
		at += sway * 22.0;
		// small plots cannot spare as much of their rims
		float room = clamp((min(size.x, size.y) - 20.0) / 60.0, 0.15, 1.0);
		float edge = min(min(vUv.x, 1.0 - vUv.x) * size.x, min(vUv.y, 1.0 - vUv.y) * size.y) - (abs(sway.x) * 16.0 + abs(sway.y) * 10.0) * room;
		float close = (1.0 - smoothstep(1.6, 4.5, pixel)) * fine;
		float turn = at.y * 1.05 + rough * 0.8;
		float furrow = (0.5 + 0.5 * sin(turn)) * close + 0.5 * (1.0 - close);
		// the ridges are lit from one side, and crops stand in rows upon them
		float lit = cos(turn) * close;
		float rows = smoothstep(0.35, 0.75, furrow + (tufts - 1.0) * 0.5 + (rough - 0.5) * 0.5);
		if (kind < 0.5) {
			// wheat: gold in summer, with the wind running through it
			color = crop(vec3(0.42, 0.60, 0.20), vec3(0.93, 0.73, 0.25), vec3(0.74, 0.61, 0.36), vec3(0.34, 0.42, 0.17));
			// sown in autumn: green rows over dark earth until spring
			color = mix(color, mix(soil * 1.25, color, rows), clamp(season.w + season.z * 0.4 - season.x * 0.5, 0.0, 1.0));
			float gust = scNoise(vPlace / 60.0 - vec2(time * 0.5, time * 0.22));
			color *= 0.88 + 0.16 * furrow + (gust - 0.5) * 0.22 * (season.x + season.y);
		} else if (kind < 1.5) {
			color = crop(vec3(0.52, 0.64, 0.27), vec3(0.86, 0.76, 0.42), vec3(0.64, 0.52, 0.32), vec3(0.60, 0.51, 0.31));
			// stubble until it is ploughed for the spring
			color = mix(color, mix(soil * 1.3, color, rows * 0.85), season.w);
			color *= 0.86 + 0.22 * furrow;
		} else if (kind < 2.5) {
			// fallow: ploughed earth
			color = crop(vec3(0.44, 0.31, 0.20), vec3(0.52, 0.42, 0.25), vec3(0.40, 0.28, 0.18), vec3(0.36, 0.28, 0.20)) * (0.74 + 0.40 * furrow) * (1.0 + 0.24 * lit);
			// weeds creep back in patches
			color = mix(color, land * 0.95, smoothstep(0.55, 0.72, noise(vPlace / 21.0 + vWhat.y * 5.0) * 0.7 + rough * 0.3) * 0.75);
		} else if (kind < 3.5) {
			// meadow, with flowers in spring
			color = crop(vec3(0.42, 0.62, 0.22), vec3(0.62, 0.62, 0.27), vec3(0.54, 0.52, 0.25), vec3(0.44, 0.46, 0.28)) * (0.86 + 0.26 * rough);
			vec2 cell = floor(vPlace / 5.0);
			float flower = step(0.90, hash(cell)) * (1.0 - smoothstep(0.8, 1.6, length(fract(vPlace / 5.0) * 5.0 - 2.5))) * close;
			color = mix(color, hash(cell + 7.0) < 0.5 ? vec3(0.97, 0.90, 0.45) : vec3(0.95, 0.93, 0.95), flower * season.x);
		} else if (kind < 4.5) {
			// earth between the vines
			color = crop(vec3(0.52, 0.46, 0.27), vec3(0.56, 0.49, 0.27), vec3(0.56, 0.42, 0.24), vec3(0.44, 0.36, 0.25)) * (0.9 + 0.2 * rough);
			float vine = smoothstep(0.25, 0.75, 0.5 + 0.5 * cos(at.y * 0.6283)) * (1.0 - fine);
			color = mix(color, crop(vec3(0.36, 0.52, 0.20), vec3(0.30, 0.46, 0.18), vec3(0.66, 0.34, 0.15), vec3(0.36, 0.28, 0.19)), vine * 0.7);
		} else if (kind > 8.5) {
			// long narrow strips, each of another family: corn, beans, bare earth, cabbages
			float strip = floor(at.x / 13.0);
			float who = hash(vec2(strip, floor(vWhat.y * 97.0)));
			float rib = 0.5 + 0.5 * sin(at.x * 1.05 + rough * 0.8);
			furrow = mix(0.5, rib, close);
			vec3 corn = crop(vec3(0.44, 0.60, 0.21), vec3(0.93, 0.75, 0.30), vec3(0.66, 0.54, 0.33), vec3(0.38, 0.42, 0.20));
			vec3 greens = crop(vec3(0.36, 0.52, 0.20), vec3(0.27, 0.46, 0.17), vec3(0.42, 0.45, 0.18), vec3(0.36, 0.36, 0.20));
			vec3 earth = crop(vec3(0.44, 0.31, 0.20), vec3(0.50, 0.38, 0.23), vec3(0.40, 0.28, 0.18), vec3(0.34, 0.26, 0.19));
			vec3 oats = crop(vec3(0.52, 0.64, 0.30), vec3(0.80, 0.76, 0.46), vec3(0.62, 0.52, 0.34), vec3(0.50, 0.46, 0.29));
			color = who < 0.3 ? corn : who < 0.55 ? greens : who < 0.75 ? earth : oats;
			color *= 0.88 + 0.22 * furrow;
			float seam = abs(fract(at.x / 13.0) - 0.5) * 13.0;
			color = mix(color, land * 0.75, smoothstep(5.2, 6.3, seam) * (1.0 - smoothstep(4.0, 9.0, pixel)) * 0.8);
		} else if (kind > 7.5) {
			// mustard, a sheet of yellow in spring
			color = crop(vec3(0.95, 0.84, 0.16), vec3(0.62, 0.62, 0.24), vec3(0.58, 0.49, 0.29), vec3(0.38, 0.40, 0.20)) * (0.88 + 0.2 * rough) * (0.94 + 0.1 * furrow);
		} else if (kind > 6.5) {
			// flax, blue while it flowers
			color = crop(vec3(0.40, 0.56, 0.28), vec3(0.42, 0.50, 0.72), vec3(0.68, 0.58, 0.36), vec3(0.40, 0.35, 0.24)) * (0.88 + 0.2 * rough) * (0.94 + 0.1 * furrow);
		} else if (kind > 5.5) {
			// pasture: grazed short, with darker tufts that the beasts leave and paths they have trodden
			color = crop(vec3(0.44, 0.62, 0.24), vec3(0.54, 0.62, 0.27), vec3(0.52, 0.53, 0.26), vec3(0.45, 0.47, 0.29)) * (0.90 + 0.2 * rough);
			color *= 1.0 - 0.20 * smoothstep(0.62, 0.78, noise(vPlace / 7.0 + 31.0));
			color = mix(color, land, 0.35);
			float path = 1.0 - smoothstep(0.02, 0.06, abs(scNoise(vPlace / 60.0 + vWhat.y * 13.0) - 0.5));
			color = mix(color, soil * 1.6, path * 0.35);
		} else {
			color = crop(vec3(0.44, 0.60, 0.25), vec3(0.50, 0.57, 0.25), vec3(0.54, 0.48, 0.24), vec3(0.42, 0.42, 0.27)) * (0.88 + 0.2 * rough);
			float shadow = 1.0 - smoothstep(3.0, 8.0, length(fract(at / 16.0) * 16.0 - 8.0));
			color *= 1.0 - shadow * 0.38;
		}
		if (kind < 1.5) color *= 1.0 + 0.10 * lit;
		color *= 0.90 + 0.20 * vWhat.y;
		// real earth and blades instead of a flat tone, thinner where the ground is poor
		float bare = kind > 1.5 && kind < 2.5 ? 1.0 : kind > 5.5 && kind < 6.5 ? 0.12 : 0.25 + 0.5 * season.w;
		color *= mix(tufts, clods, bare) * 0.85 + 0.15;
		color = mix(color, soil * 1.5, bare * 0.45);
		color = mix(dot(color, vec3(0.30, 0.55, 0.15)) * vec3(1.02, 1.0, 0.92), color, 0.80);
		color = mix(color, land, 0.16 + 0.30 * smoothstep(0.45, 0.85, scNoise(vPlace / 75.0 + vWhat.y * 9.0)));
		// burnt by an army: field by field, with ash lying in drifts, until weeds and corn come back in patches
		float fire = 0.0;
		for (int i = 0; i < 8; i++) {
			if (burnt[i].w <= 0.0) continue;
			float far = length(vPlace - burnt[i].xy) / burnt[i].z + (fract(vWhat.y * 37.0) - 0.5) * 0.6;
			fire = max(fire, burnt[i].w * (1.0 - smoothstep(0.8, 1.0, far)));
		}
		if (fire > 0.0) {
			float left = smoothstep(0.0, 0.3, fire * 1.3 - scNoise(vPlace / 48.0) * 0.55 - rough * 0.3);
			float ash = smoothstep(0.52, 0.78, noise(vPlace / 27.0 + 9.0) * 0.6 + rough * 0.4);
			color = mix(color, mix(vec3(0.085, 0.072, 0.062), vec3(0.34, 0.32, 0.30), ash * 0.75) * (0.7 + 0.45 * furrow) * clods, left * 0.94);
		}
		// ploughed up to an uneven, overgrown edge
		float ragged = edge + (rough - 0.5) * 12.0 + (tufts - 1.0) * 4.0;
		color = mix(land * 0.80, color, smoothstep(2.5, 6.5, ragged));
		alpha = shown * smoothstep(0.0, 6.0, ragged);
		// furrows show through the snow, and hold the rain
		lies -= (mix(0.55, 0.24, snow) * (1.0 - furrow) + 0.04) * close;
		color = mix(color, scSky(vPlace) * 0.8, smoothstep(0.45, 0.95, wet) * smoothstep(0.62, 0.9, 1.0 - furrow + (rough - 0.5) * 0.7) * close * bare * 0.6);
	} else if (kind < 10.5) {
		// a river: banks, a darker bed and ripples that run downstream
		float side = abs(vUv.y);
		float ragged = side + (rough - 0.5) * 0.22;
		float flow = noise(vec2(vUv.x / 26.0 - time * 0.55, vUv.y * 2.2)) * 0.6 + noise(vec2(vUv.x / 9.0 - time * 1.1, vUv.y * 4.0)) * 0.4;
		color = mix(vec3(0.13, 0.33, 0.42), vec3(0.27, 0.50, 0.54), smoothstep(0.1, 0.8, side));
		color += vec3(0.42, 0.48, 0.48) * smoothstep(0.62, 0.86, flow) * 0.55;
		color = mix(color, vec3(0.80, 0.88, 0.93) * (0.88 + 0.2 * rough), smoothstep(0.35, 0.8, snow * season.w * 1.2 + (side - 0.5) * 0.5) * 0.8);
		lies = smoothstep(0.62, 0.8, ragged) * 0.9;
		wet *= 0.3;
		color = mix(color, soil * 1.15, smoothstep(0.70, 0.84, ragged));
		alpha = 1.0 - smoothstep(0.88, 1.0, ragged);
	} else {
		// a dirt road with two ruts, or a fainter track
		float track = step(11.5, kind);
		float side = abs(vUv.y) + (rough - 0.5) * 0.34;
		float rut = 1.0 - smoothstep(0.08, 0.2, abs(abs(vUv.y) - 0.42));
		color = mix(vec3(0.63, 0.51, 0.34), vec3(0.45, 0.34, 0.22), rut * 0.7 * (1.0 - smoothstep(2.0, 6.0, pixel)));
		color = mix(color, vec3(0.42, 0.45, 0.22), (1.0 - smoothstep(0.0, 0.2, abs(vUv.y))) * 0.4);
		color = mix(color, soil * 1.75, 0.5) * (0.6 + 0.4 * clods) * (0.9 + 0.2 * rough);
		color = mix(color, vec3(0.38, 0.29, 0.20), season.z * 0.25);
		// rain turns it to mud, which wheels and hooves churn up and carry over the edges. Each cart has cut its own ruts
		float mud = smoothstep(0.12, 0.7, wet);
		float bend = noise(vec2(vUv.x / 70.0, 3.0)) - 0.5, near = (1.0 - smoothstep(1.4, 4.0, pixel)) * fine;
		float cut = min(abs(abs(vUv.y + bend * 0.25) - 0.42), abs(abs(vUv.y - bend * 0.5) - 0.30));
		float groove = 1.0 - smoothstep(0.03, 0.11, cut);
		vec3 mire = soil * vec3(0.80, 0.68, 0.55) * (0.45 + 0.75 * clods) * (0.75 + 0.5 * noise(vPlace / 5.0));
		color = mix(color, mire, mud * 0.8);
		color *= 1.0 - (0.22 + 0.33 * mud) * groove * near;
		// one lip of every rut catches the light
		color *= 1.0 + 0.30 * near * (0.4 + 0.6 * mud) * (smoothstep(0.10, 0.14, cut) - smoothstep(0.14, 0.2, cut));
		side -= mud * (0.10 + 0.22 * (rough - 0.4));
		rut = max(rut * 0.7, groove);
		alpha = (1.0 - smoothstep(0.62, 0.95, side)) * mix(0.96, mix(0.7, 0.9, mud), track);
		// wheels keep the ruts free of snow; rain turns them to mud and water
		lies = 0.80 - 0.55 * rut;
		color = mix(color, scSky(vPlace) * 0.85, smoothstep(0.4, 0.9, wet) * rut * smoothstep(0.40, 0.62, noise(vPlace / 13.0)) * 0.75);
	}
	color *= mix(1.0, kind > 10.5 ? 0.78 : 0.62, wet);
	color = mix(color, snowy, snow * lies);
	// the snowed-in land around shines through
	if (kind < 9.5) alpha *= 1.0 - 0.45 * snow * lies;
	glFragColor = vec4(color, alpha);
}
//@ sultanPrints.vert
precision highp float;
in vec3 position;
in vec4 color;
in float born;
uniform mat4 viewProjection;
uniform float now;
out vec4 vPrint;
#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#ifdef INSTANCESCOLOR
in vec4 instanceColor;
#endif
#if defined(THIN_INSTANCES) && !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
in vec4 previousWorld0;in vec4 previousWorld1;in vec4 previousWorld2;in vec4 previousWorld3;
#ifdef THIN_INSTANCES
uniform mat4 previousWorld;
#endif
#endif
#else
#if !defined(WORLD_UBO)
uniform mat4 world;
#endif
#if defined(VELOCITY) || defined(PREPASS_VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
uniform mat4 previousWorld;
#endif
#endif

void main(void) {
	#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

	float age = clamp((now - born) / 7.0, 0.0, 1.0);
	vPrint = vec4(color.rgb, color.a * (1.0 - age * age * age));
	gl_Position = viewProjection * finalWorld * vec4(position, 1.0);
}
//@ sultanPrints.frag
precision highp float;
in vec4 vPrint;
uniform float strength;
layout(location = 0) out vec4 glFragColor;
void main(void) {
	glFragColor = vec4(vPrint.rgb, vPrint.a * strength);
}
//@ sultanMeadow.vert
precision highp float;
in vec3 position; // which side of the picture this is, and how far up
in vec4 world0; // of the whole tuft: its place in the square, and two numbers of its own
in float born; // one more number of the tuft
uniform mat4 viewProjection;
uniform vec4 around; // middle of the square, its side, how tall everything stands
uniform vec2 ahead; // the way the player looks
uniform vec2 size; // of a tuft: half its width, its height
uniform vec4 scSeason;
uniform vec4 scSun;
uniform vec2 scHalf;
uniform float scTime;
uniform vec4 burnt[8];
uniform highp sampler2D heights;
uniform sampler2D growth;
uniform sampler2D scTrodden;
uniform sampler2D scCover;
uniform sampler2D scClimate;
out vec3 vColor;
out vec2 vCell;
out vec2 vDead; // 1 for a dead stalk, -1 for grass, 0 for corn, and how much snow lies on it
out vec3 vHead; // colour of seeds and flowers

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}

float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}
// the great landscapes, as in game/lands.blood: sands, dry grassland and moors, 0..1 each
vec3 scLands(vec2 p) {
	if (p.y > -1650.0 && p.y < 3030.0) return vec3(0.0); // none of them reaches so far
	float south = smoothstep(0.0, 1.0, (-p.y - 2300.0 + 380.0 * sin(p.x / 900.0) + 260.0 * sin(p.x / 370.0 + p.y / 500.0)) / 1500.0);
	float west = smoothstep(0.0, 1.0, (600.0 - p.x) / 900.0);
	float north = smoothstep(0.0, 1.0, (p.y - 3700.0 + 420.0 * sin(p.x / 800.0) + 240.0 * sin(p.x / 310.0 - p.y / 420.0)) / 1500.0);
	return vec3(south * west, south * (1.0 - west), north);
}

void main(void) {
	vec2 uv = vec2(position.y, born), uv2 = world0.zw;
	float side = around.z;
	vec2 root = around.xy + mod(world0.xy * side - around.xy + side * 0.5, side) - side * 0.5;
	vec2 at = root;
	vec2 map = clamp(at / scHalf * 0.5 + 0.5, 0.001, 0.999);
	vDead = vec2(0.0);
	vec3 grows = textureLod(growth, map, 0.0).rgb;
	grows *= 1.0 - smoothstep(0.12, 0.6, textureLod(scTrodden, map, 0.0).r); // nothing grows where people walk
	float corn = step(grows.r, grows.g);
	float share = max(grows.r, grows.g);
	// the rim of the square is ragged and low, so that nobody sees where it ends
	vec2 off = abs(root - around.xy) / (side * 0.5);
	float rim = 1.0 - smoothstep(0.72, 0.98, max(off.x, off.y) + (uv.y - 0.5) * 0.2);
	vec3 lands = scLands(at);
	// in the desert only a tussock here and there
	float stands = step(uv.y * 0.92 + 0.04, share * (1.0 - 0.93 * lands.x * (1.0 - corn))) * rim * around.w;
	if (stands < 0.02) {
		gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
		vColor = vec3(0.0);
		vCell = vec2(0.0);
		vHead = vec3(0.0);
		return;
	}
	float big = scNoise(at / 430.0 + 5.0), mid = scNoise(at / 90.0);
	float dry = textureLod(scCover, map, 0.0).b + scSeason.y * 0.12;
	// mostly thick sward, here and there tall grass gone to seed, thin wisps where it is dry
	float seeds = step(0.90 - 0.10 * scSeason.y - 0.30 * lands.y, uv2.x) * (1.0 - corn);
	float wisps = step(uv2.x, clamp(dry * 0.7 + lands.y * 0.25 + lands.x, 0.04, 1.0 - 0.45 * lands.y)) * (1.0 - corn);
	float heath = lands.z > 0.0 ? lands.z * smoothstep(0.42, 0.58, scNoise(at / 260.0 + 17.0) * 0.6 + scNoise(at / 83.0) * 0.4) : 0.0;
	float heather = step(uv2.x * 0.9 + 0.05, heath) * (1.0 - corn);
	seeds *= 1.0 - heather;
	wisps *= 1.0 - heather;
	float grass = size.y * (0.62 + 0.62 * mid) * (1.0 - 0.30 * scSeason.w + 0.25 * scSeason.x + 0.20 * scSeason.y) * (1.0 + 0.65 * seeds + 0.30 * wisps - 0.12 * heather + 0.35 * lands.y);
	float ear = 7.4 * (0.30 + 0.35 * scSeason.x + 0.75 * scSeason.y - 0.1 * scSeason.z);
	// only the tips look out of deep snow
	float snow = scSnow(at);
	float lot = fract(uv.y * 37.0 + uv2.x * 11.0);
	// in winter dead stalks stand here and there where the grass was, and the young corn lies under the snow
	float dead = step(lot, clamp(scSeason.w * 1.5 - 0.15, 0.0, 1.0)) * (1.0 - corn);
	float kind = floor(fract(uv2.x * 7.0) * 4.0);
	float few = min(0.985, mix(0.70, 0.90, snow) + 0.16 * (0.5 - big) + 0.12 * (0.5 - mid));
	stands *= mix(1.0 - step(uv2.x, 1.2 * snow), step(few, uv2.x), dead);
	grass = mix(grass, size.y * mix(1.25, 0.95, step(2.5, kind)) * (0.75 + 0.5 * mid), dead);
	// where a siege has burnt the fields only charred stubble is left, and new growth comes up tuft by tuft
	float fire = 0.0;
	for (int i = 0; i < 8; i++) {
		if (burnt[i].w <= 0.0) continue;
		float far = length(at - burnt[i].xy) / burnt[i].z + (mid - 0.5) * 0.5 + (1.0 - corn) * 0.35;
		fire = max(fire, burnt[i].w * (1.0 - smoothstep(0.8, 1.0, far)));
	}
	fire = step(lot, fire * 1.15 - 0.05);
	stands *= mix(1.0, step(0.45, uv2.x), fire);
	float tall = mix(1.0, 0.42, fire) * mix(grass, ear, corn) * (1.0 - 0.35 * snow * (1.0 - dead)) * stands * (0.6 + 0.4 * share) * (0.8 + 0.4 * uv2.y);
	// the wind runs over the land in gusts
	float gust = scNoise(at / 150.0 - vec2(scTime * 0.55, scTime * 0.24));
	float sway = (gust - 0.25) * 0.75 + sin(scTime * 2.3 + uv2.y * 6.28 + at.x * 0.05) * 0.09;
	float up = uv.x;
	vec3 p = vec3(at.x, 14.0 + textureLod(heights, map, 0.0).r, at.y);
	float wide = size.x * (0.8 + 0.45 * uv2.y) * smoothstep(0.0, 0.3, stands) * mix(1.0, 0.80, dead);
	float turned = (uv.y - 0.5) * 0.6;
	p.xz += position.x * wide * (vec2(ahead.y, -ahead.x) * cos(turned) + ahead * sin(turned));
	p.x += up * tall * sway * 0.5;
	// they lean away from the camera, which looks down on them, and so show their whole height
	p.xz += ahead * up * tall * (0.6 + sway * 0.2);
	p.y += up * tall;
	vec4 cell = corn > 0.5 ? vec4(0.5, 0.0, 0.25, 0.20) : vec4(heather > 0.5 ? 0.75 : seeds > 0.5 ? 0.25 : wisps > 0.5 ? 0.5 : 0.0, 0.0, 0.25, 1.0);
	cell = mix(cell, vec4(kind * 0.25, 0.0, 0.25, 0.5), dead);
	float across = uv2.y < 0.5 ? position.x : -position.x;
	vCell = cell.xy + vec2(0.003) + (cell.zw - 0.006) * vec2(across * 0.5 + 0.5, up);
	gl_Position = viewProjection * vec4(p, 1.0);

	vec3 green = mix(vec3(0.265, 0.320, 0.130), vec3(0.355, 0.385, 0.165), big * 0.5 + uv2.y * 0.5);
	vec3 straw = vec3(0.600, 0.520, 0.280);
	float yellow = clamp(smoothstep(0.25, 0.8, dry) * 0.8 + scSeason.y * 0.35 + scSeason.z * 0.45 + scSeason.w * 0.25 - scSeason.x * 0.3 + lands.y * 0.55 + lands.x * 0.7 + lands.z * 0.12, 0.0, 1.0);
	vec3 meadow = mix(green, straw, yellow * (0.55 + 0.6 * uv.y));
	meadow = mix(meadow, vec3(0.360, 0.300, 0.200), heather * 0.8);
	vec3 field = mix(vec3(0.360, 0.440, 0.165), vec3(0.310, 0.350, 0.150), scSeason.w);
	field = mix(field, vec3(0.880, 0.660, 0.240), scSeason.y);
	field = mix(field, vec3(0.680, 0.540, 0.300), scSeason.z);
	vec3 tone = mix(meadow, field, corn);
	float wet = scWet(at);
	tone *= 1.0 - 0.17 * wet;
	tone *= mix(0.86, 1.32, up) * (0.84 + 0.32 * uv2.y) * (0.88 + 0.35 * gust);
	// flowers on the longest blades of the hay meadows
	float flower = step(0.95, uv2.x) * grows.b * step(0.5, up) * (scSeason.x + 0.35 * scSeason.y);
	tone = mix(tone, uv.y < 0.4 ? vec3(0.95, 0.83, 0.30) : uv.y < 0.7 ? vec3(0.93, 0.92, 0.90) : vec3(0.78, 0.30, 0.34), flower);
	vec3 stalk = kind < 0.5 ? vec3(0.52, 0.41, 0.28) : kind < 1.5 ? vec3(0.60, 0.49, 0.34) : kind < 2.5 ? vec3(0.50, 0.32, 0.20) : vec3(0.76, 0.64, 0.43);
	tone = mix(tone, stalk * (0.8 + 0.4 * uv2.y) * (1.0 - 0.3 * scWet(at)), dead);
	tone = mix(tone, vec3(0.80, 0.85, 0.92), snow * smoothstep(0.16, 0.0, up)); // the foot is snowed in
	tone = mix(tone, mix(vec3(0.075, 0.066, 0.060), vec3(0.20, 0.17, 0.14), up * uv2.y), fire * (1.0 - snow));
	vDead = vec2(dead > 0.5 ? 1.0 : corn > 0.5 ? 0.0 : -1.0, snow);
	vHead = heather > 0.5 ? mix(vec3(0.38, 0.29, 0.21), vec3(0.60, 0.37, 0.56), max(scSeason.y, scSeason.z * 0.8)) : mix(vec3(0.42, 0.42, 0.22), vec3(0.58, 0.49, 0.29), clamp(scSeason.y + scSeason.z + lands.y, 0.0, 1.0));
	vHead *= (0.85 + 0.3 * uv2.y) * (1.0 - 0.32 * wet) * (1.0 - scCloud(at) * 0.33);
	vColor = tone * (1.0 - scCloud(at) * 0.33);
}
//@ sultanMeadow.frag
precision highp float;
in vec3 vColor;
in vec2 vCell;
in vec2 vDead;
in vec3 vHead;
uniform sampler2D plants;
uniform sampler2D stalks;
uniform sampler2D blades; // see blades.blood
layout(location = 0) out vec4 glFragColor;
void main(void) {
	if (vDead.x < -0.5) {
		vec4 blade = texture(blades, vCell);
		vec2 bx = dFdx(vCell) * vec2(1024.0, 256.0), by = dFdy(vCell) * vec2(1024.0, 256.0);
		float far = max(0.0, 0.5 * log2(max(0.0001, max(dot(bx, bx), dot(by, by)))));
		if (blade.a * (1.0 + far * 0.22) < 0.42) discard;
		// thin yellow tips, dark roots, and light that shines through where a blade is thin
		vec3 grass = vColor * (0.42 + 1.18 * blade.r) * mix(vec3(0.94, 1.03, 0.90), vec3(1.18, 1.06, 0.78), blade.g);
		grass = mix(grass, vHead * (0.55 + 0.75 * blade.r), blade.b);
		glFragColor = vec4(mix(grass, vec3(0.86, 0.90, 0.96), vDead.y * smoothstep(0.7, 1.0, blade.r) * 0.5), 1.0);
		return;
	}
	vec4 plant = vDead.x > 0.5 ? texture(stalks, vCell) : texture(plants, vCell);
	// smaller copies of the picture are blurred: without this, blades would vanish from afar
	vec2 tx = dFdx(vCell) * 2048.0, ty = dFdy(vCell) * 2048.0;
	float level = max(0.0, 0.5 * log2(max(0.0001, max(dot(tx, tx), dot(ty, ty)))));
	if (plant.a * (1.0 + level * 0.16 * (1.0 - vDead.x)) < mix(0.36, 0.14, vDead.x)) discard;
	vec3 color = vColor * mix(vec3(0.5), plant.rgb, 0.75) * 1.7;
	// snow rests on the upper sides, which are the bright ones in the picture
	color = mix(color, vec3(0.86, 0.90, 0.96), vDead.x * vDead.y * smoothstep(0.46, 0.62, plant.r) * 0.55);
	// thin stalks cover only a part of what is behind them
	color = mix(color, mix(vec3(0.44, 0.39, 0.25), vec3(0.80, 0.85, 0.92), vDead.y), vDead.x * (1.0 - smoothstep(0.05, 0.48, plant.a)) * 0.72);
	glFragColor = vec4(color, 1.0);
}
//@ sultanTemporal.frag
precision highp float;
in vec2 vUV;
uniform sampler2D textureSampler;
uniform highp sampler2D depthSampler;
uniform sampler2D historySampler; // rgb and how much has been gathered, 1 = MOST
uniform mat4 back; // from this frame's screen to where the same place was in the last one
uniform vec4 sizes; // of the small picture, of the large one
uniform vec2 shake; // where this frame looks inside its pixels
uniform vec2 state; // the camera moved, there is a history
#define MOST 14.0
vec3 toLight(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), c.r * 0.5 - c.b * 0.5, dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 toColor(vec3 c) { float t = c.x - c.z; return vec3(t + c.y, c.x + c.z, t - c.y); }
// Catmull-Rom out of nine smooth reads: plain ones would blur a little more with every frame the camera moves
vec4 past(vec2 uv) {
	vec2 at = uv * sizes.zw, mid = floor(at - 0.5) + 0.5, f = at - mid;
	vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
	vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
	vec2 a = (mid - 1.0) / sizes.zw, b = (mid + w2 / w12) / sizes.zw, c = (mid + 2.0) / sizes.zw;
	vec4 sum = texture(historySampler, b) * w12.x * w12.y;
	sum += texture(historySampler, vec2(b.x, a.y)) * w12.x * w0.y + texture(historySampler, vec2(b.x, c.y)) * w12.x * w3.y;
	sum += texture(historySampler, vec2(a.x, b.y)) * w0.x * w12.y + texture(historySampler, vec2(c.x, b.y)) * w3.x * w12.y;
	return sum / (w12.x * w12.y + w12.x * (w0.y + w3.y) + w12.y * (w0.x + w3.x));
}
layout(location = 0) out vec4 glFragColor;
void main(void) {
	vec2 at = vUV * sizes.xy + shake;
	ivec2 mid = ivec2(floor(at)), last = ivec2(sizes.xy) - 1;
	float enlarged = sizes.z / sizes.x;
	vec3 sum = vec3(0.0), mean = vec3(0.0), square = vec3(0.0), low = vec3(9.0), high = vec3(-9.0);
	float total = 0.0, weights = 0.0, closest = 99.0;
	// how much a neighbour counts falls off like a bell, and a bell is one across times one upwards
	vec3 offX = vec3(-0.5, 0.5, 1.5) + float(mid.x) - at.x, offY = vec3(-0.5, 0.5, 1.5) + float(mid.y) - at.y;
	vec3 bellX = exp(-0.7 * offX * offX), bellY = exp(-0.7 * offY * offY);
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		ivec2 cell = clamp(mid + ivec2(x, y), ivec2(0), last);
		vec3 c = toLight(texelFetch(textureSampler, cell, 0).rgb);
		vec2 off = vec2(mid + ivec2(x, y)) + 0.5 - at;
		float d = dot(off, off);
		// Lanczos of two lobes, as FSR writes it
		float d4 = min(d, 4.0), l = 0.4 * d4 - 1.0, k = 0.25 * d4 - 1.0;
		float w = (25.0 / 16.0 * l * l - 9.0 / 16.0) * k * k;
		sum += c * w;
		total += w;
		// a sample close to the middle of the large pixel says more about it
		closest = min(closest, d);
		float g = bellX[x + 1] * bellY[y + 1];
		mean += c * g;
		square += c * c * g;
		weights += g;
		low = min(low, c);
		high = max(high, c);
	}
	vec3 now = clamp(sum / max(total, 0.001), low, high);
	float trust = max(exp(-1.6 * closest * enlarged * enlarged), 0.04);
	vec2 from = vUV;
	if (state.x > 0.5) {
		// the nearest thing around leads, or the edges of moving shapes would fray. The middle and the corners are enough to find it
		float near = 1.0;
		vec2 nearAt = vec2(mid) + 0.5;
		for (int i = 0; i < 5; i++) {
			ivec2 cell = clamp(mid + (i == 4 ? ivec2(0) : ivec2((i & 1) * 2 - 1, (i & 2) - 1)), ivec2(0), last);
			float depth = texelFetch(depthSampler, cell, 0).r;
			if (depth < near) { near = depth; nearAt = vec2(cell) + 0.5; }
		}
		vec2 here = nearAt / sizes.xy;
		vec4 was = back * vec4(here * 2.0 - 1.0, near * 2.0 - 1.0, 1.0);
		from += was.xy / was.w * 0.5 + 0.5 - (here - shake / sizes.xy);
	}
	if (state.y < 0.5 || any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) {
		glFragColor = vec4(toColor(now), trust / MOST);
		return;
	}
	// nothing moved: every pixel was there before
	vec4 old = state.x > 0.5 ? past(from) : texelFetch(historySampler, ivec2(gl_FragCoord.xy), 0);
	float gathered = clamp(old.a, 0.0, 1.0) * MOST;
	vec3 kept = toLight(old.rgb);
	mean /= weights;
	vec3 spread = sqrt(max(square / weights - mean * mean, 0.0)) * (state.x > 0.5 ? 1.1 : 1.3) + 0.004;
	// pulled towards the middle of what is there now, not cut off per channel, which would shift the hue
	vec3 middle = clamp(mean, low, high), away = kept - middle;
	vec3 beyond = abs(away) / spread;
	float far = max(beyond.x, max(beyond.y, beyond.z));
	if (far > 1.0) {
		kept = middle + away / far;
		gathered *= mix(1.0, 0.02, clamp((far - 1.0) * 0.5, 0.0, 1.0)); // snowflakes and birds: start again
	}
	gathered = min(gathered, state.x > 0.5 ? MOST * 0.6 : MOST);
	vec3 result = mix(kept, now, trust / (gathered + trust));
	// fires and glints are brighter than white. The hair less keeps the sharpening from dividing by zero on plain white
	glFragColor = vec4(clamp(toColor(result), 0.0, 8.0) * 0.9993, min(1.0, (gathered + trust) / MOST));
}
//@ sultanLeafShadow.vert
in vec3 position;
#ifdef NORMAL
in vec3 normal;
#endif
#if NUM_BONE_INFLUENCERS>0
in vec4 matricesIndices;in vec4 matricesWeights;
#if NUM_BONE_INFLUENCERS>4
in vec4 matricesIndicesExtra;in vec4 matricesWeightsExtra;
#endif
#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#ifdef BONETEXTURE
uniform highp sampler2D boneSampler;uniform vec2 boneTextureInfo;
#else
uniform mat4 mBones[BonesPerMesh];
#endif
#ifdef BONES_VELOCITY_ENABLED
uniform mat4 mPreviousBones[BonesPerMesh];
#endif
#ifdef BONETEXTURE
#define inline
mat4 readMatrixFromRawSampler(sampler2D smp,float index)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4; 
int textureWidth=int(boneTextureInfo.x);int y=int(offset)/textureWidth;int x=int(offset) % textureWidth;vec4 m0=texelFetch(smp,ivec2(x+0,y),0);vec4 m1=texelFetch(smp,ivec2(x+1,y),0);vec4 m2=texelFetch(smp,ivec2(x+2,y),0);vec4 m3=texelFetch(smp,ivec2(x+3,y),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float y=floor(offset/boneTextureInfo.x);float x=offset-y*boneTextureInfo.x;float dy=1.0/boneTextureInfo.y;float dx=1.0/boneTextureInfo.x;vec4 m0=texture(smp,vec2(dx*(x+0.5),dy*(y+0.5)));vec4 m1=texture(smp,vec2(dx*(x+1.5),dy*(y+0.5)));vec4 m2=texture(smp,vec2(dx*(x+2.5),dy*(y+0.5)));vec4 m3=texture(smp,vec2(dx*(x+3.5),dy*(y+0.5))); 
return mat4(m0,m1,m2,m3);
#endif
}
#endif
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform float bakedVertexAnimationTime;
#if !defined(WEBGL2) && !defined(WEBGPU)
uniform vec2 bakedVertexAnimationTextureSizeInverted;
#endif
uniform vec4 bakedVertexAnimationSettings;uniform sampler2D bakedVertexAnimationTexture;
#ifdef INSTANCES
in vec4 bakedVertexAnimationSettingsInstanced;
#endif
#define inline
mat4 readMatrixFromRawSamplerVAT(sampler2D smp,float index,float frame)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4;int frameUV=int(frame);vec4 m0=texelFetch(smp,ivec2(offset+0,frameUV),0);vec4 m1=texelFetch(smp,ivec2(offset+1,frameUV),0);vec4 m2=texelFetch(smp,ivec2(offset+2,frameUV),0);vec4 m3=texelFetch(smp,ivec2(offset+3,frameUV),0);return mat4(m0,m1,m2,m3);
#else
float offset=index*4.0;float frameUV=(frame+0.5)*bakedVertexAnimationTextureSizeInverted.y;float dx=bakedVertexAnimationTextureSizeInverted.x;vec4 m0=texture(smp,vec2(dx*(offset+0.5),frameUV));vec4 m1=texture(smp,vec2(dx*(offset+1.5),frameUV));vec4 m2=texture(smp,vec2(dx*(offset+2.5),frameUV));vec4 m3=texture(smp,vec2(dx*(offset+3.5),frameUV));return mat4(m0,m1,m2,m3);
#endif
}
#endif

#ifdef MORPHTARGETS
uniform float morphTargetInfluences[NUM_MORPH_INFLUENCERS];
#ifdef MORPHTARGETS_TEXTURE 
uniform float morphTargetTextureIndices[NUM_MORPH_INFLUENCERS];uniform vec3 morphTargetTextureInfo;uniform highp sampler2DArray morphTargets;vec3 readVector3FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0).xyz;
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV).xyz;
#endif
}
vec4 readVector4FromRawSampler(int targetIndex,float vertexIndex)
{ 
#if defined(WEBGL2) || defined(WEBGPU)
int textureWidth=int(morphTargetTextureInfo.y);int y=int(vertexIndex)/textureWidth;int x=int(vertexIndex) % textureWidth;return texelFetch(morphTargets,ivec3(x,y,int(morphTargetTextureIndices[targetIndex])),0);
#else
float y=floor(vertexIndex/morphTargetTextureInfo.y);float x=vertexIndex-y*morphTargetTextureInfo.y;vec3 textureUV=vec3((x+0.5)/morphTargetTextureInfo.y,(y+0.5)/morphTargetTextureInfo.z,morphTargetTextureIndices[targetIndex]);return texture(morphTargets,textureUV);
#endif
}
#endif
#endif


#ifdef INSTANCES
in vec4 world0;in vec4 world1;in vec4 world2;in vec4 world3;
#endif
const float PI=3.1415926535897932384626433832795;const float TWO_PI=6.283185307179586;const float HALF_PI=1.5707963267948966;const float RECIPROCAL_PI=0.3183098861837907;const float RECIPROCAL_PI2=0.15915494309189535;const float RECIPROCAL_PI4=0.07957747154594767;const float HALF_MIN=5.96046448e-08; 
const float LinearEncodePowerApprox=2.2;const float GammaEncodePowerApprox=1.0/LinearEncodePowerApprox;const vec3 LuminanceEncodeApprox=vec3(0.2126,0.7152,0.0722);const float Epsilon=0.0000001;
#define saturate(x) clamp(x,0.0,1.0)
#define absEps(x) abs(x)+Epsilon
#define maxEps(x) max(x,Epsilon)
#define saturateEps(x) clamp(x,Epsilon,1.0)
mat3 transposeMat3(mat3 inMatrix) {vec3 i0=inMatrix[0];vec3 i1=inMatrix[1];vec3 i2=inMatrix[2];mat3 outMatrix=mat3(
vec3(i0.x,i1.x,i2.x),
vec3(i0.y,i1.y,i2.y),
vec3(i0.z,i1.z,i2.z)
);return outMatrix;}
mat3 inverseMat3(mat3 inMatrix) {float a00=inMatrix[0][0],a01=inMatrix[0][1],a02=inMatrix[0][2];float a10=inMatrix[1][0],a11=inMatrix[1][1],a12=inMatrix[1][2];float a20=inMatrix[2][0],a21=inMatrix[2][1],a22=inMatrix[2][2];float b01=a22*a11-a12*a21;float b11=-a22*a10+a12*a20;float b21=a21*a10-a11*a20;float det=a00*b01+a01*b11+a02*b21;return mat3(b01,(-a22*a01+a02*a21),(a12*a01-a02*a11),
b11,(a22*a00-a02*a20),(-a12*a00+a02*a10),
b21,(-a21*a00+a01*a20),(a11*a00-a01*a10))/det;}
#if USE_EXACT_SRGB_CONVERSIONS
vec3 toLinearSpaceExact(vec3 color)
{vec3 nearZeroSection=0.0773993808*color;vec3 remainingSection=pow(0.947867299*(color+vec3(0.055)),vec3(2.4));
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.04045)));
#else
return
vec3(
color.r<=0.04045 ? nearZeroSection.r : remainingSection.r,
color.g<=0.04045 ? nearZeroSection.g : remainingSection.g,
color.b<=0.04045 ? nearZeroSection.b : remainingSection.b);
#endif
}
vec3 toGammaSpaceExact(vec3 color)
{vec3 nearZeroSection=12.92*color;vec3 remainingSection=1.055*pow(color,vec3(0.41666))-vec3(0.055);
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
return mix(remainingSection,nearZeroSection,lessThanEqual(color,vec3(0.0031308)));
#else
return
vec3(
color.r<=0.0031308 ? nearZeroSection.r : remainingSection.r,
color.g<=0.0031308 ? nearZeroSection.g : remainingSection.g,
color.b<=0.0031308 ? nearZeroSection.b : remainingSection.b);
#endif
}
#endif
float toLinearSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=0.0773993808*color;float remainingSection=pow(0.947867299*(color+0.055),2.4);return color<=0.04045 ? nearZeroSection : remainingSection;
#else
return pow(color,LinearEncodePowerApprox);
#endif
}
vec3 toLinearSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toLinearSpaceExact(color);
#else
return pow(color,vec3(LinearEncodePowerApprox));
#endif
}
vec4 toLinearSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toLinearSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(LinearEncodePowerApprox)),color.a);
#endif
}
float toGammaSpace(float color)
{
#if USE_EXACT_SRGB_CONVERSIONS
float nearZeroSection=12.92*color;float remainingSection=1.055*pow(color,0.41666)-0.055;return color<=0.0031308 ? nearZeroSection : remainingSection;
#else
return pow(color,GammaEncodePowerApprox);
#endif
}
vec3 toGammaSpace(vec3 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return toGammaSpaceExact(color);
#else
return pow(color,vec3(GammaEncodePowerApprox));
#endif
}
vec4 toGammaSpace(vec4 color)
{
#if USE_EXACT_SRGB_CONVERSIONS
return vec4(toGammaSpaceExact(color.rgb),color.a);
#else
return vec4(pow(color.rgb,vec3(GammaEncodePowerApprox)),color.a);
#endif
}
float square(float value)
{return value*value;}
vec3 square(vec3 value)
{return value*value;}
float pow5(float value) {float sq=value*value;return sq*sq*value;}
vec3 double_refract(vec3 I,vec3 N,float eta) {vec3 Tfront=refract(I,N,1.0/eta);vec3 Nback=normalize(reflect(N,Tfront));return refract(Tfront,-Nback,eta);}
float getLuminanceUnclamped(vec3 color)
{return dot(color,LuminanceEncodeApprox);}
float getLuminance(vec3 color)
{return saturate(getLuminanceUnclamped(color));}
float getRand(vec2 seed) {return fract(sin(dot(seed.xy ,vec2(12.9898,78.233)))*43758.5453);}
float dither(vec2 seed,float varianceAmount) {float rand=getRand(seed);float normVariance=varianceAmount/255.0;float dither=mix(-normVariance,normVariance,rand);return dither;}
const float rgbdMaxRange=255.;vec4 toRGBD(vec3 color) {float maxRGB=maxEps(max(color.r,max(color.g,color.b)));float D =max(rgbdMaxRange/maxRGB,1.);D =saturate(floor(D)/255.);vec3 rgb=color.rgb*D;rgb=toGammaSpace(rgb);return vec4(saturate(rgb),D);}
vec3 fromRGBD(vec4 rgbd) {rgbd.rgb=toLinearSpace(rgbd.rgb);return rgbd.rgb/rgbd.a;}
vec3 parallaxCorrectNormal( vec3 vertexPos,vec3 origVec,vec3 cubeSize,vec3 cubePos ) {vec3 invOrigVec=vec3(1.)/origVec;vec3 halfSize=cubeSize*0.5;vec3 intersecAtMaxPlane=(cubePos+halfSize-vertexPos)*invOrigVec;vec3 intersecAtMinPlane=(cubePos-halfSize-vertexPos)*invOrigVec;vec3 largestIntersec=max(intersecAtMaxPlane,intersecAtMinPlane);float distance=min(min(largestIntersec.x,largestIntersec.y),largestIntersec.z);vec3 intersectPositionWS=vertexPos+origVec*distance;return intersectPositionWS-cubePos;}
vec3 equirectangularToCubemapDirection(vec2 uv) {float longitude=uv.x*TWO_PI-PI;float latitude=HALF_PI-uv.y*PI;vec3 direction;direction.x=cos(latitude)*sin(longitude);direction.y=sin(latitude);direction.z=cos(latitude)*cos(longitude);return direction;}
float sqrtClamped(float value) {return sqrt(max(value,0.));}
float avg(vec3 value) {return dot(value,vec3(0.333333333));}
#if defined(WEBGL2) || defined(WEBGPU) || defined(NATIVE)
precision highp int;uint extractBits(uint value,int offset,int width) {return (value>>offset) & ((1u<<width)-1u);}
int onlyBitPosition(uint value) {return (floatBitsToInt(float(value))>>23)-0x7f;}
vec3 singleScatterToMultiScatterAlbedo(vec3 rho_ss) {vec3 s=sqrt(max(vec3(1.0)-rho_ss,vec3(0.0)));return (vec3(1.0)-s)*(vec3(1.0)-vec3(0.139)*s)/(vec3(1.0)+vec3(1.17)*s);}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return 1.0-s*s;}
vec3 multiScatterToSingleScatterAlbedo(vec3 rho_ms,float aniso) {vec3 s=4.09712+4.20863*rho_ms-sqrt(9.59217+41.6808*rho_ms+17.7126*rho_ms*rho_ms);s=mix(s,vec3(1.0),vec3(lessThanEqual(rho_ms,vec3(0.0))));return (1.0-s*s)/maxEps(1.0-aniso*s*s);}
float min3(vec3 v) {return min(v.x,min(v.y,v.z));}
float max3(vec3 v) {return max(v.x,max(v.y,v.z));}
float uint2float(uint i) {return uintBitsToFloat(0x3F800000u | (i>>9u))-1.0;}
vec2 plasticSequence(const uint rstate) {return vec2(uint2float(rstate*3242174889u),
uint2float(rstate*2447445414u));}
#endif

layout(std140,column_major) uniform;
layout(std140,column_major) uniform;uniform Scene {mat4 viewProjection;
#ifdef MULTIVIEW
mat4 viewProjectionR;
#endif 
mat4 view;mat4 projection;vec4 vEyePosition;mat4 inverseProjection;};

#ifdef WEBGL2
uniform mat4 world;uniform float visibility;
#else
layout(std140,column_major) uniform;uniform Mesh
{mat4 world;float visibility;};
#endif
#define WORLD_UBO


#ifdef ALPHATEXTURE
out vec2 vUV;uniform mat4 diffuseMatrix;
#ifdef UV1
in vec2 uv;
#endif
#ifdef UV2
in vec2 uv2;
#endif
#endif
#if SM_NORMALBIAS==1
uniform vec3 lightDataSM;
#endif
uniform vec3 biasAndScaleSM;uniform vec2 depthValuesSM;out float vDepthMetricSM;
#if SM_USEDISTANCE==1
out vec3 vPositionWSM;
#endif
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
out float zSM;
#endif

#ifdef CLIPPLANE
uniform vec4 vClipPlane;out float fClipDistance;
#endif
#ifdef CLIPPLANE2
uniform vec4 vClipPlane2;out float fClipDistance2;
#endif
#ifdef CLIPPLANE3
uniform vec4 vClipPlane3;out float fClipDistance3;
#endif
#ifdef CLIPPLANE4
uniform vec4 vClipPlane4;out float fClipDistance4;
#endif
#ifdef CLIPPLANE5
uniform vec4 vClipPlane5;out float fClipDistance5;
#endif
#ifdef CLIPPLANE6
uniform vec4 vClipPlane6;out float fClipDistance6;
#endif

#define CUSTOM_VERTEX_DEFINITIONS
void main(void)
{vec3 positionUpdated=position;
#ifdef UV1
vec2 uvUpdated=uv;
#endif
#ifdef UV2
vec2 uv2Updated=uv2;
#endif
#ifdef NORMAL
vec3 normalUpdated=normal;
#endif
#ifdef MORPHTARGETS
#ifdef MORPHTARGETS_TEXTURE
float vertexID;
#endif
#endif


#ifdef INSTANCES
mat4 finalWorld=mat4(world0,world1,world2,world3);
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=mat4(previousWorld0,previousWorld1,
previousWorld2,previousWorld3);
#endif
#ifdef THIN_INSTANCES
finalWorld=world*finalWorld;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
finalPreviousWorld=previousWorld*finalPreviousWorld;
#endif
#endif
#else
mat4 finalWorld=world;
#if defined(PREPASS_VELOCITY) || defined(VELOCITY) || defined(PREPASS_VELOCITY_LINEAR) || defined(VELOCITY_LINEAR)
mat4 finalPreviousWorld=previousWorld;
#endif
#endif

#ifndef BAKED_VERTEX_ANIMATION_TEXTURE
#if NUM_BONE_INFLUENCERS>0
mat4 influence;
#ifdef BONETEXTURE
influence=readMatrixFromRawSampler(boneSampler,matricesIndices[0])*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[1])*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[2])*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=readMatrixFromRawSampler(boneSampler,matricesIndices[3])*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[0])*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[1])*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[2])*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=readMatrixFromRawSampler(boneSampler,matricesIndicesExtra[3])*matricesWeightsExtra[3];
#endif
#else
influence=mBones[int(matricesIndices[0])]*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
influence+=mBones[int(matricesIndices[1])]*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
influence+=mBones[int(matricesIndices[2])]*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
influence+=mBones[int(matricesIndices[3])]*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
influence+=mBones[int(matricesIndicesExtra[0])]*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
influence+=mBones[int(matricesIndicesExtra[1])]*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
influence+=mBones[int(matricesIndicesExtra[2])]*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
influence+=mBones[int(matricesIndicesExtra[3])]*matricesWeightsExtra[3];
#endif
#endif
finalWorld=finalWorld*influence;
#endif
#endif

#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
#define BVASNAME bakedVertexAnimationSettingsInstanced
#else
#define BVASNAME bakedVertexAnimationSettings
#endif
float VATStartFrame=BVASNAME.x;float VATEndFrame=BVASNAME.y;float VATOffsetFrame=BVASNAME.z;float VATSpeed=BVASNAME.w;float totalFrames=VATEndFrame-VATStartFrame+1.0;float time=bakedVertexAnimationTime*VATSpeed/totalFrames;float frameCorrection=time<1.0 ? 0.0 : 1.0;float numOfFrames=totalFrames-frameCorrection;float VATFrameNum=fract(time)*numOfFrames;VATFrameNum=mod(VATFrameNum+VATOffsetFrame,numOfFrames);VATFrameNum=floor(VATFrameNum);VATFrameNum+=VATStartFrame+frameCorrection;mat4 VATInfluence;VATInfluence=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[0],VATFrameNum)*matricesWeights[0];
#if NUM_BONE_INFLUENCERS>1
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[1],VATFrameNum)*matricesWeights[1];
#endif
#if NUM_BONE_INFLUENCERS>2
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[2],VATFrameNum)*matricesWeights[2];
#endif
#if NUM_BONE_INFLUENCERS>3
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndices[3],VATFrameNum)*matricesWeights[3];
#endif
#if NUM_BONE_INFLUENCERS>4
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[0],VATFrameNum)*matricesWeightsExtra[0];
#endif
#if NUM_BONE_INFLUENCERS>5
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[1],VATFrameNum)*matricesWeightsExtra[1];
#endif
#if NUM_BONE_INFLUENCERS>6
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[2],VATFrameNum)*matricesWeightsExtra[2];
#endif
#if NUM_BONE_INFLUENCERS>7
VATInfluence+=readMatrixFromRawSamplerVAT(bakedVertexAnimationTexture,matricesIndicesExtra[3],VATFrameNum)*matricesWeightsExtra[3];
#endif
finalWorld=finalWorld*VATInfluence;}
#endif

vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);
#ifdef NORMAL
mat3 normWorldSM=mat3(finalWorld);
#if defined(INSTANCES) && defined(THIN_INSTANCES)
vec3 vNormalW=normalUpdated/vec3(dot(normWorldSM[0],normWorldSM[0]),dot(normWorldSM[1],normWorldSM[1]),dot(normWorldSM[2],normWorldSM[2]));vNormalW=normalize(normWorldSM*vNormalW);
#else
#ifdef NONUNIFORMSCALING
normWorldSM=transposeMat3(inverseMat3(normWorldSM));
#endif
vec3 vNormalW=normalize(normWorldSM*normalUpdated);
#endif
#endif
#if SM_NORMALBIAS==1
#if SM_DIRECTIONINLIGHTDATA==1
vec3 worldLightDirSM=normalize(-lightDataSM.xyz);
#else
vec3 directionToLightSM=lightDataSM.xyz-worldPos.xyz;vec3 worldLightDirSM=normalize(directionToLightSM);
#endif
float ndlSM=dot(vNormalW,worldLightDirSM);float sinNLSM=sqrt(1.0-ndlSM*ndlSM);float normalBiasSM=biasAndScaleSM.y*sinNLSM;
#ifdef SM_NORMALBIAS_TWOSIDED
normalBiasSM*=sign(ndlSM);
#endif
worldPos.xyz-=vNormalW*normalBiasSM;
#endif

gl_Position=viewProjection*worldPos;
#if SM_USEDISTANCE==1
vPositionWSM=worldPos.xyz;
#endif
#if SM_DEPTHTEXTURE==1
#ifdef IS_NDC_HALF_ZRANGE
#define BIASFACTOR 0.5
#else
#define BIASFACTOR 1.0
#endif
#ifdef USE_REVERSE_DEPTHBUFFER
gl_Position.z-=biasAndScaleSM.x*gl_Position.w*BIASFACTOR;
#else
gl_Position.z+=biasAndScaleSM.x*gl_Position.w*BIASFACTOR;
#endif
#endif
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
zSM=gl_Position.z;gl_Position.z=0.0;
#elif SM_DEPTHCLAMP==2
gl_Position.z+=2.0*biasAndScaleSM.x*gl_Position.w; // the card clamps what is left
#elif SM_USEDISTANCE==0
#ifdef USE_REVERSE_DEPTHBUFFER
vDepthMetricSM=(-gl_Position.z+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
vDepthMetricSM=(gl_Position.z+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#endif

#ifdef ALPHATEXTURE
#ifdef UV1
vUV=vec2(diffuseMatrix*vec4(uvUpdated,1.0,0.0));
#endif
#ifdef UV2
vUV=vec2(diffuseMatrix*vec4(uv2Updated,1.0,0.0));
#endif
#endif
#ifdef CLIPPLANE
fClipDistance=dot(worldPos,vClipPlane);
#endif
#ifdef CLIPPLANE2
fClipDistance2=dot(worldPos,vClipPlane2);
#endif
#ifdef CLIPPLANE3
fClipDistance3=dot(worldPos,vClipPlane3);
#endif
#ifdef CLIPPLANE4
fClipDistance4=dot(worldPos,vClipPlane4);
#endif
#ifdef CLIPPLANE5
fClipDistance5=dot(worldPos,vClipPlane5);
#endif
#ifdef CLIPPLANE6
fClipDistance6=dot(worldPos,vClipPlane6);
#endif

}
//@ sultanLeafShadow.frag
uniform float scShed;
#if SM_FLOAT==0
vec4 pack(float depth)
{const vec4 bit_shift=vec4(255.0*255.0*255.0,255.0*255.0,255.0,1.0);const vec4 bit_mask=vec4(0.0,1.0/255.0,1.0/255.0,1.0/255.0);vec4 res=fract(depth*bit_shift);res-=res.xxyz*bit_mask;return res;}
float unpack(vec4 color)
{const vec4 bit_shift=vec4(1.0/(255.0*255.0*255.0),1.0/(255.0*255.0),1.0/255.0,1.0);return dot(color,bit_shift);}
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
float bayerDither2(vec2 _P) {return mod(2.0*_P.y+_P.x+1.0,4.0);}
float bayerDither4(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5*mod(_P,4.0)); 
return 4.0*bayerDither2(P1)+bayerDither2(P2);}
float bayerDither8(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5 *mod(_P,4.0)); 
vec2 P4=floor(0.25*mod(_P,8.0)); 
return 4.0*(4.0*bayerDither2(P1)+bayerDither2(P2))+bayerDither2(P4);}

uniform vec2 softTransparentShadowSM;
#endif
in float vDepthMetricSM;
#if SM_USEDISTANCE==1
uniform vec3 lightDataSM;in vec3 vPositionWSM;
#endif
uniform vec3 biasAndScaleSM;uniform vec2 depthValuesSM;
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
in float zSM;
#endif

#ifdef ALPHATEXTURE
in vec2 vUV;uniform sampler2D diffuseSampler;
#endif
#ifdef ALPHATESTFACTOR
uniform float alphaTestFactor;
#endif
#ifdef CLIPPLANE
in float fClipDistance;
#endif
#ifdef CLIPPLANE2
in float fClipDistance2;
#endif
#ifdef CLIPPLANE3
in float fClipDistance3;
#endif
#ifdef CLIPPLANE4
in float fClipDistance4;
#endif
#ifdef CLIPPLANE5
in float fClipDistance5;
#endif
#ifdef CLIPPLANE6
in float fClipDistance6;
#endif

#define CUSTOM_FRAGMENT_DEFINITIONS
layout(location = 0) out vec4 glFragColor;
void main(void)
{
#if defined(CLIPPLANE) || defined(CLIPPLANE2) || defined(CLIPPLANE3) || defined(CLIPPLANE4) || defined(CLIPPLANE5) || defined(CLIPPLANE6)
if (false) {}
#endif
#ifdef CLIPPLANE
else if (fClipDistance>0.0)
{discard;}
#endif
#ifdef CLIPPLANE2
else if (fClipDistance2>0.0)
{discard;}
#endif
#ifdef CLIPPLANE3
else if (fClipDistance3>0.0)
{discard;}
#endif
#ifdef CLIPPLANE4
else if (fClipDistance4>0.0)
{discard;}
#endif
#ifdef CLIPPLANE5
else if (fClipDistance5>0.0)
{discard;}
#endif
#ifdef CLIPPLANE6
else if (fClipDistance6>0.0)
{discard;}
#endif

#ifdef ALPHATEXTURE
vec4 opacityMap=texture(diffuseSampler,vUV);
#ifdef ALPHAFROMRED
float alphaFromAlphaTexture=opacityMap.r;
#else
float alphaFromAlphaTexture=opacityMap.a;
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
if (softTransparentShadowSM.y==1.0) {opacityMap.rgb=opacityMap.rgb*vec3(0.3,0.59,0.11);alphaFromAlphaTexture=opacityMap.x+opacityMap.y+opacityMap.z;}
#endif
#ifdef ALPHATESTVALUE
#ifdef ALPHATESTFACTOR
if (alphaFromAlphaTexture*alphaTestFactor<ALPHATESTVALUE)
discard;
#else
if (alphaFromAlphaTexture<ALPHATESTVALUE)
discard;
#endif
#endif
#endif
#if SM_SOFTTRANSPARENTSHADOW==1
#ifdef ALPHATEXTURE
if ((bayerDither8(floor(mod(gl_FragCoord.xy,8.0))))/64.0>=softTransparentShadowSM.x*alphaFromAlphaTexture) discard;
#else
if ((bayerDither8(floor(mod(gl_FragCoord.xy,8.0))))/64.0>=softTransparentShadowSM.x) discard;
#endif
#endif

#if defined(ALPHATEXTURE) && defined(ALPHATESTVALUE)
{
	bool twig = vUV.x > 0.75 && vUV.y > 0.125 && vUV.y < 0.25;
	if (!twig && alphaFromAlphaTexture < 0.2) discard;
	if (vUV.x > 0.5 && vUV.y > 0.25 && vUV.y < 0.5) {
		vec2 leaf = floor(vUV * 170.0);
		if (fract(sin(dot(leaf, vec2(12.9898, 78.233))) * 43758.5453) < scShed) discard;
	}
}
#endif
float depthSM=vDepthMetricSM;
#if defined(SM_DEPTHCLAMP) && SM_DEPTHCLAMP==1
#if SM_USEDISTANCE==1
depthSM=(length(vPositionWSM-lightDataSM)+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
#ifdef USE_REVERSE_DEPTHBUFFER
depthSM=(-zSM+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#else
depthSM=(zSM+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#endif
depthSM=clamp(depthSM,0.0,1.0);
#ifdef USE_REVERSE_DEPTHBUFFER
gl_FragDepth=clamp(1.0-depthSM,0.0,1.0);
#else
gl_FragDepth=clamp(depthSM,0.0,1.0); 
#endif
#elif SM_USEDISTANCE==1
depthSM=(length(vPositionWSM-lightDataSM)+depthValuesSM.x)/depthValuesSM.y+biasAndScaleSM.x;
#endif
#if SM_ESM==1
depthSM=clamp(exp(-min(87.,biasAndScaleSM.z*depthSM)),0.,1.);
#endif
#if SM_FLOAT==2
// the depth the card keeps by itself is all that is needed
#elif SM_FLOAT==1
glFragColor=vec4(depthSM,1.0,1.0,1.0);
#else
glFragColor=pack(depthSM);
#endif
return;
}
//@ kernelBlurVaryingDeclaration.part
varying vec2 sampleCoord{X};
//@ kernelBlurVertex.part
sampleCoord{X}=sampleCenter+delta*KERNEL_OFFSET{X};
//@ kernelBlurFragment.part
#ifdef DOF
factor=sampleCoC(sampleCoord{X}); 
computedWeight=KERNEL_WEIGHT{X}*factor;sumOfWeights+=computedWeight;
#else
computedWeight=KERNEL_WEIGHT{X};
#endif
#ifdef PACKEDFLOAT
blend+=unpack(texture2D(textureSampler,sampleCoord{X}))*computedWeight;
#else
blend+=texture2D(textureSampler,sampleCoord{X})*computedWeight;
#endif
//@ kernelBlurFragment2.part
#ifdef DOF
factor=sampleCoC(sampleCenter+delta*KERNEL_DEP_OFFSET{X});computedWeight=KERNEL_DEP_WEIGHT{X}*factor;sumOfWeights+=computedWeight;
#else
computedWeight=KERNEL_DEP_WEIGHT{X};
#endif
#ifdef PACKEDFLOAT
blend+=unpack(texture2D(textureSampler,sampleCenter+delta*KERNEL_DEP_OFFSET{X}))*computedWeight;
#else
blend+=texture2D(textureSampler,sampleCenter+delta*KERNEL_DEP_OFFSET{X})*computedWeight;
#endif
//@ fade.vertex.CUSTOM_VERTEX_DEFINITIONS
#ifdef INSTANCES
in vec4 ditheredFade;
#endif
out vec4 vDitheredTileFade;
//@ fade.vertex.CUSTOM_VERTEX_MAIN_BEGIN
#ifdef INSTANCES
vDitheredTileFade = ditheredFade;
#else
vDitheredTileFade = vec4(0.0);
#endif
//@ fade.fragment.CUSTOM_FRAGMENT_DEFINITIONS
float bayerDither2(vec2 _P) {return mod(2.0*_P.y+_P.x+1.0,4.0);}
float bayerDither4(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5*mod(_P,4.0)); 
return 4.0*bayerDither2(P1)+bayerDither2(P2);}
float bayerDither8(vec2 _P) {vec2 P1=mod(_P,2.0); 
vec2 P2=floor(0.5 *mod(_P,4.0)); 
vec2 P4=floor(0.25*mod(_P,8.0)); 
return 4.0*(4.0*bayerDither2(P1)+bayerDither2(P2))+bayerDither2(P4);}

uniform vec4 ditheredFadeSettings;
in vec4 vDitheredTileFade;

bool shouldDiscardDitheredTileFragment(vec2 position, vec4 materialSettings, vec4 instanceSettings) {
    vec2 bounds = materialSettings.xy;
#ifdef INSTANCES
    if (instanceSettings.z > 0.5 && instanceSettings.w == materialSettings.w) {
        bounds = instanceSettings.xy;
    }
#endif
    float ditheredFadeSample = bayerDither8(floor(position)) / 64.0;
    return materialSettings.z > 0.5 && (ditheredFadeSample < bounds.x || ditheredFadeSample >= bounds.y);
}
//@ fade.fragment.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR
if (shouldDiscardDitheredTileFragment(gl_FragCoord.xy, ditheredFadeSettings, vDitheredTileFade)) {
    discard;
}
//@ fade.ubo

//@ ground.fragment.CUSTOM_FRAGMENT_DEFINITIONS
uniform sampler2D scCoast;
uniform sampler2D scClimate;

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p, float deep) {
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}


uniform highp sampler2DArray scTiles; // rgb and height
uniform sampler2D scCover; // woodland floor, marsh, dry soil
uniform sampler2D scRelief; // slope to the east and north, and how rocky the land is
uniform sampler2D scTrodden; // yards and footpaths, see hamlets.blood
// a material close up, and a wide turned copy of it that hides the repeats and still shows from higher up
vec4 sgTile(float layer, float size, vec2 p, vec2 dx, vec2 dy, float wide, float fine) {
	vec4 near = textureGrad(scTiles, vec3(p / size, layer), dx / size, dy / size);
	if (fine < 0.5) return near;
	mat2 turned = mat2(0.829, 0.559, -0.559, 0.829);
	float large = size * 3.3;
	vec4 far = textureGrad(scTiles, vec3(turned * p / large + 0.37, layer), turned * dx / large, turned * dy / large);
	return mix(near, far, wide);
}
// one material over another: the higher grains of both show first along the seam
vec4 sgOver(vec4 low, vec4 high, float share) {
	float at = share * 2.0 - 1.0 + (high.a - low.a) * 0.9 * (1.0 - abs(share * 2.0 - 1.0));
	return mix(low, high, smoothstep(-0.3, 0.3, at));
}
// the great landscapes, as in game/lands.blood: sands, dry grassland and moors, 0..1 each
vec3 scLands(vec2 p) {
	if (p.y > -1650.0 && p.y < 3030.0) return vec3(0.0); // none of them reaches so far
	float south = smoothstep(0.0, 1.0, (-p.y - 2300.0 + 380.0 * sin(p.x / 900.0) + 260.0 * sin(p.x / 370.0 + p.y / 500.0)) / 1500.0);
	float west = smoothstep(0.0, 1.0, (600.0 - p.x) / 900.0);
	float north = smoothstep(0.0, 1.0, (p.y - 3700.0 + 420.0 * sin(p.x / 800.0) + 240.0 * sin(p.x / 310.0 - p.y / 420.0)) / 1500.0);
	return vec3(south * west, south * (1.0 - west), north);
}
// the backs of the dunes: light on the side of the wind, shade below the crest, fine ripples close up
float scDunes(vec2 p, float pixel) {
	float along = dot(p, vec2(0.36, 0.93)) / 105.0 + scNoise(p / 330.0) * 3.4 + scNoise(p / 95.0 + 7.0) * 0.5;
	float at = fract(along), high = smoothstep(0.30, 0.62, scNoise(p / 540.0 + 31.0));
	float lee = smoothstep(0.66, 0.76, at) * (1.0 - smoothstep(0.88, 1.0, at));
	float ripple = sin(dot(p, vec2(0.52, 1.0)) * 1.15 + along * 9.0) * (1.0 - smoothstep(0.35, 1.1, pixel));
	return 1.0 + high * (0.16 * smoothstep(0.0, 0.6, at) * (1.0 - lee) - 0.34 * lee) + 0.045 * ripple;
}
vec4 scGround(vec2 p, vec2 halfSize, vec4 season, float fine) {
	vec2 at = clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999);
	vec3 cover = texture(scCover, at).rgb;
	vec3 land = texture(scRelief, at).rgb;
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	// close up only a hint of the wide copy, or its blades would be giants beside the houses
	float wide = mix(0.10, 0.74, smoothstep(0.55, 3.5, pixel));
	float steep = length((land.rg * 255.0 - 128.0) / 127.0 * 1.2);
	float big = scNoise(p / 1150.0) * 0.6 + scNoise(p / 430.0 + 5.0) * 0.4;
	float mid = scNoise(p / 150.0 + 9.0) * 0.6 + scNoise(p / 52.0) * 0.4;

	vec3 lands = scLands(p);
	float dry = cover.b + season.y * 0.12 + (big - 0.5) * 0.35 + lands.x * 0.80 + lands.y * 0.34 - lands.z * 0.12;
	float steppe = smoothstep(0.22, 0.62, dry + (mid - 0.5) * 0.45);
	float sand = smoothstep(0.80, 1.05, dry + (mid - 0.5) * 0.3 - lands.y * 0.22);
	float soil = smoothstep(0.60, 0.80, mid * 0.62 + big * 0.28 + steep * 0.42) * 0.85;
	float worn = texture(scTrodden, at).r;
	if (worn > 0.02) soil = max(soil, smoothstep(0.18, 0.62, worn + (scGrit(p / 17.0) - 0.5) * 0.35));
	float leaf = smoothstep(0.30, 0.72, cover.r * (1.0 - 0.7 * lands.x) + (mid - 0.5) * 0.35);
	float wet = smoothstep(0.32, 0.70, cover.g + (mid - 0.5) * 0.3 + lands.z * (0.20 * big - 0.06));
	float stone = smoothstep(0.38, 0.72, land.b * (0.42 + steep * 1.1) + smoothstep(0.45, 0.95, steep) * 0.8 + (mid - 0.5) * 0.4 + lands.z * 0.13);

	vec4 g = sgTile(0.0, 118.0, p, dx, dy, wide, fine);
	// the seasons in the grass
	vec3 turn = vec3(0.97, 1.07, 0.92) + season.x * vec3(0.00, 0.20, -0.08) + season.y * vec3(0.34, 0.14, -0.04) + season.z * vec3(0.44, -0.02, -0.16) + season.w * vec3(0.16, 0.02, 0.10);
	g.rgb *= turn * mix(vec3(0.88, 0.96, 0.90), vec3(1.20, 1.10, 0.98), big * 0.6 + mid * 0.4);
	// clover, moss and lush hollows keep the green from being one colour
	float lush = scNoise(p / 210.0 + 61.0);
	g.rgb *= mix(vec3(0.99, 1.01, 0.95), vec3(0.88, 1.03, 0.96), smoothstep(0.20, 0.80, lush));
	// heather on the moors: brown most of the year, purple when summer ends
	float heath = lands.z > 0.0 ? lands.z * smoothstep(0.42, 0.58, scNoise(p / 260.0 + 17.0) * 0.6 + scNoise(p / 83.0) * 0.4) : 0.0;
	if (heath > 0.0) g.rgb = mix(g.rgb, dot(g.rgb, vec3(0.4, 0.5, 0.1)) * mix(vec3(1.30, 1.06, 0.84), vec3(1.46, 0.98, 1.24), max(season.y, season.z * 0.8)), heath * 0.72);
	if (steppe > 0.01) {
		vec4 dryGrass = sgTile(1.0, 130.0, p, dx, dy, wide, fine);
		dryGrass.rgb *= mix(vec3(1.0), turn, 0.55) * mix(vec3(1.0), vec3(1.16, 1.04, 0.80), lands.y);
		g = sgOver(g, dryGrass, steppe);
	}
	if (soil > 0.01) g = sgOver(g, sgTile(5.0, 96.0, p, dx, dy, wide, fine), soil);
	if (sand > 0.01) {
		vec4 sands = sgTile(2.0, 190.0, p, dx, dy, wide * 0.6, fine);
		if (lands.x > 0.05) sands.rgb *= mix(vec3(1.0), vec3(1.10, 1.0, 0.86) * scDunes(p, pixel), lands.x);
		g = sgOver(g, sands, sand);
	}
	if (leaf > 0.01) {
		vec4 floor_ = sgTile(3.0, 88.0, p, dx, dy, wide * 0.7, fine);
		floor_.rgb *= vec3(1.0) + season.z * vec3(0.30, 0.06, -0.15) + season.x * vec3(-0.06, 0.08, 0.0);
		g = sgOver(g, floor_, leaf);
	}
	if (wet > 0.01) g = sgOver(g, sgTile(4.0, 104.0, p, dx, dy, wide * 0.6, fine), wet);
	if (stone > 0.01) g = sgOver(g, sgTile(6.0, 260.0, p, dx, dy, wide * 0.7, fine), stone);
	g.rgb *= 0.86 + 0.28 * big;
	// the gaps between blades and clods lie in the dark
	g.rgb *= mix(1.0, 0.80 + 0.62 * smoothstep(0.12, 0.80, g.a), 1.0 - smoothstep(0.8, 4.0, pixel));
	return g;
}

// height of the drifts: long backs across the land, crests on them and ripples close up
float ssDrift(vec2 p, float close) {
	vec2 b = vec2(p.x * 0.92 + p.y * 0.39, p.y * 0.92 - p.x * 0.39);
	b.y += (scNoise(b / vec2(260.0, 180.0)) - 0.5) * 80.0;
	// rounded on the windward side; crests only in some stretches, or they would look like contour lines
	float crest = scNoise(b / vec2(210.0, 78.0));
	float sharp = 1.0 - abs(scNoise(b / vec2(150.0, 47.0) + 21.0) * 2.0 - 1.0);
	float h = scNoise(b / vec2(560.0, 250.0) + 4.0) * 24.0 + crest * 9.0 + sharp * sharp * 3.6 * smoothstep(0.45, 0.75, scNoise(p / 410.0 + 13.0));
	if (close > 0.0) {
		float ripple = 1.0 - abs(scGrit(b / vec2(66.0, 15.0) + 9.0) * 2.0 - 1.0);
		h += ripple * 0.9 * close;
	}
	return h;
}
vec3 scSnowfield(vec2 p, float fine, inout float snow) {
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	float close = 1.0 - smoothstep(1.6, 5.0, pixel);
	float wide = mix(0.15, 0.6, smoothstep(0.55, 3.5, pixel));
	vec4 photo = sgTile(7.0, 430.0, p, dx, dy, wide, fine);
	vec3 grain = photo.rgb / vec3(0.675, 0.690, 0.729);
	float step_ = max(2.0, pixel);
	float h = ssDrift(p, close);
	vec3 n = normalize(vec3(h - ssDrift(p + vec2(step_, 0.0), close), step_, h - ssDrift(p + vec2(0.0, step_), close)));
	// the low sun gilds one side of a drift, the other one only sees the blue sky
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	float lit = (dot(n, toSun) - toSun.y) * scSun.z + (n.z * -0.18 - n.x * 0.08) * (1.0 - 0.6 * scSun.z);
	vec3 color = mix(vec3(0.58, 0.665, 0.785), vec3(0.835, 0.87, 0.915), smoothstep(-0.32, 0.03, lit));
	color = mix(color, vec3(1.0, 0.985, 0.95), smoothstep(0.0, 0.24, lit));
	color *= mix(vec3(1.0), grain, 0.20);
	// swept bare between the drifts, where stubble and earth look out
	float swept = scNoise(p / 330.0 + 3.0) * 0.5 + scNoise(p / 88.0) * 0.3 + (1.0 - h / 34.0) * 0.32 + (1.0 - grain.g) * 0.16;
	snow *= 1.0 - 0.75 * smoothstep(0.74, 0.96, swept + (1.0 - snow) * 0.25);
	// crystals glitter in the sun
	float glint = step(0.988, scHash(floor(p / 1.3))) * (1.0 - smoothstep(0.5, 1.3, pixel)) * step(0.0, lit);
	return color + glint * 0.35 * scSun.z;
}
//@ ground.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
{
	vec2 p = vPositionW.xz;
	float shore = (texture(scCoast, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
	// the sea lies over the rest of it: nothing below would show there. The margin keeps whole blocks of pixels together at the shore
	if (shore < 1.6 + 2.0 * fwidth(shore)) {
		vec4 ground = scGround(p, scHalf, scSeason, scFine);
		float bump = ground.a;
		// terraced hillsides in the warm lands: walls of field stone, and strips of earth and green between them
		vec3 slopes = texture(scRelief, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).rgb;
		float steepness = length((slopes.rg * 255.0 - 128.0) / 127.0 * 1.2);
		vec4 climate = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)); // warm, -, snow, wet
		float warmth = climate.r, terraced = 0.0;
		// level, steep, cold and rocky land has none
		if (steepness > 0.17 && steepness < 0.85 && warmth > 0.02 && slopes.b < 0.8) terraced = smoothstep(0.17, 0.26, steepness) * (1.0 - smoothstep(0.62, 0.85, steepness)) * smoothstep(0.52, 0.60, scNoise(p / 760.0 + 40.0)) * smoothstep(0.02, 0.2, warmth) * (1.0 - smoothstep(0.5, 0.8, slopes.b));
		float riser = 0.0;
		if (terraced > 0.0) {
			float step_ = (vPositionW.y + (scNoise(p / 85.0) - 0.5) * 7.0) / 10.0, tall = fwidth(step_);
			float rung = fract(step_), seen = terraced * (1.0 - smoothstep(0.25, 0.6, tall));
			riser = (1.0 - smoothstep(0.20, 0.20 + tall + 0.03, rung)) * smoothstep(0.0, tall + 0.02, rung) * seen;
			float strip = scGrit(vec2(floor(step_) * 7.3, 2.0) + p / 340.0);
			vec3 grown_ = mix(vec3(0.42, 0.33, 0.21), mix(vec3(0.36, 0.42, 0.19), vec3(0.55, 0.47, 0.24), max(scSeason.y, scSeason.z)), smoothstep(0.35, 0.6, strip)) * (0.7 + 0.6 * bump);
			ground.rgb = mix(ground.rgb, grown_, 0.62 * seen);
			ground.rgb *= 1.0 - 0.35 * seen * smoothstep(0.80, 1.0, rung); // the shade of the wall above
			vec3 stones = vec3(0.60, 0.55, 0.47) * (0.55 + 0.7 * scGrit(vec2(p.x + p.y, p.x - p.y) / 3.2));
			ground.rgb = mix(ground.rgb, stones, riser * 0.85);
		}
		// blades and stones stick out of thin snow
		float snow = scSnow(p, climate.b);
		vec3 snowy = vec3(0.0);
		if (snow > 0.0) {
			// less of it reaches the floor of the woods
			vec3 grown = texture(scCover, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).rgb;
			snow *= 1.0 - 0.38 * smoothstep(0.25, 0.8, grown.r);
			snowy = scSnowfield(p, scFine, snow);
			// frozen marshes
			if (grown.g > 0.35) snowy = mix(snowy, vec3(0.52, 0.64, 0.72), smoothstep(0.35, 0.75, grown.g) * smoothstep(0.45, 0.6, scNoise(p / 60.0)) * 0.75);
			// what looks out of the snow is dead and brown
			ground.rgb = mix(ground.rgb, dot(ground.rgb, vec3(0.4, 0.5, 0.1)) * vec3(1.45, 1.27, 1.02), 0.7);
		}
		snow *= smoothstep(0.0, 0.4, snow * 1.16 - bump * 0.36 + 0.06);
		// rain soaks in, darkens the land and stands in the hollows
		float wet = climate.a * (1.0 - snow);
		float pool = 0.0;
		if (wet > 0.0) {
			ground.rgb *= mix(vec3(1.0), vec3(0.72, 0.71, 0.71), wet);
			pool = smoothstep(0.50, 0.62, scNoise(p / 38.0) * 0.62 + scGrit(p / 11.0) * 0.26 + (0.5 - bump) * 0.5 + wet * 0.16 - 0.06);
			pool *= smoothstep(0.35, 0.8, wet) * smoothstep(0.965, 0.992, normalW.y) * scFine;
			float flat_ = 1.0 - max(dot(viewDirectionW, normalW), 0.0);
			ground.rgb = mix(ground.rgb, scSky(p) * (0.80 + 0.25 * scGrit(p / 5.0 + scTime * 1.4)), pool * 0.62);
			ground.rgb += scSky(p) * wet * (0.03 + 0.30 * flat_ * flat_);
			// while it rains drops ring in the puddles
			if (pool > 0.05 && wet > 0.9) {
				vec2 square = floor(p / 6.5);
				float own = scHash(square), beat = fract(scTime * 1.3 + own * 9.0);
				float far = length(fract(p / 6.5) - 0.3 - 0.4 * vec2(own, scHash(square + 31.0)));
				ground.rgb += (1.0 - smoothstep(0.0, 0.055, abs(far - beat * 0.32))) * (1.0 - beat) * pool * 0.42 * (1.0 - smoothstep(0.6, 1.8, length(fwidth(p))));
			}
		}
		ground.rgb = mix(ground.rgb, snowy, snow * 0.96);
		float ashore = 1.0 - smoothstep(-0.5, 1.5, shore);
		baseColor.rgb = mix(baseColor.rgb, ground.rgb, ashore);
		// blades, ripples and stones catch the light, as long as they are larger than a pixel
		vec3 ax = dFdx(vPositionW), ay = dFdy(vPositionW);
		float right = dFdx(bump), up = dFdy(bump);
		float near = (1.0 - smoothstep(0.9, 5.0, max(length(ax), length(ay)))) * scFine * ashore * (1.0 - snow * 0.93) * (1.0 - pool) * (1.0 + wet * 0.5);
		if (near > 0.0) {
			vec3 across = cross(ay, normalW), along = cross(normalW, ax);
			float area = dot(ax, across);
			vec3 rise = sign(area) * (right * across + up * along);
			vec3 tilt = -rise * 3.4 * near / max(abs(area), 0.0001);
			normalW = normalize(normalW + tilt * min(1.0, 0.75 / max(length(tilt), 0.0001)));
		}
	}
}
//@ ground.ubo
vec4 scSeason;
vec4 scSun;
vec2 scHalf;
float scTime;
float scFine;
float scStep;
//@ season.vertex.CUSTOM_VERTEX_DEFINITIONS
out float vScPick;
//@ season.vertex.CUSTOM_VERTEX_MAIN_END
vScPick = fract(sin(dot(floor(finalWorld[3].xz), vec2(12.9898, 78.233))) * 43758.5453);
//@ season.fragment.CUSTOM_FRAGMENT_DEFINITIONS
uniform sampler2D scClimate;
in float vScPick;

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}

float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}
//@ season.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
{
	vec3 key = baseColor.rgb;
#if defined(SCKEYED) && defined(VERTEXCOLOR) && defined(DIFFUSE)
	key = vColor.rgb;
#endif
	vec3 hue = key / max(max(key.r, key.g), max(key.b, 0.001));
	float light = max(baseColor.r, baseColor.g);
	// oak leaves are told apart by their colour: pines and palms are greener, grass is yellower
	float leaf = step(0.999, hue.g) * step(0.68, hue.r) * step(hue.r, 0.82);
	float grass = step(0.999, hue.g) * step(0.86, hue.r);
	// fruit trees have a green of their own, see BLOSSOM in town-models.ts: white and pink in spring
	float fruit = step(0.999, hue.g) * step(0.61, hue.r) * step(hue.r, 0.672);
	float pick = vScPick;
	float twig = 0.0;
#if defined(SCWILD) && SCWILD > 0
	// one plant after another withers, and comes back in spring
	float gone = step(pick, clamp(scSeason.w * 1.5 - 0.15, 0.0, 1.0));
	if ((SCWILD == 1) == (gone > 0.5)) discard;
#endif
#if defined(SCKEYED) && defined(VERTEXCOLOR) && defined(DIFFUSE)
	{
		// smaller copies of the picture are blurred: without this, leaves would vanish from afar
		vec2 texel = vDiffuseUV * 2048.0;
		vec2 tx = dFdx(texel), ty = dFdy(texel);
		float level = max(0.0, 0.5 * log2(max(dot(tx, tx), dot(ty, ty))));
		// the bare boughs between the leaves have a place of their own on the sheet, see BOUGHS in foliage.ts
#if SCWILD == 0
		twig = step(0.75, vDiffuseUV.x) * step(0.125, vDiffuseUV.y) * step(vDiffuseUV.y, 0.25);
#endif
		// leaves fall in late autumn and come back in spring; shrubs keep some until they wither, see SCWILD
#if SCWILD == 1
		float most = 0.72;
#else
		float most = 1.0;
#endif
		float fallen = step(scHash(floor(vDiffuseUV * 170.0) + floor(pick * 64.0)), (leaf + fruit) * max(min(most, scSeason.w * 1.9), smoothstep(0.75, 1.0, scSeason.z) * 0.3));
#if SCWILD == 2
		if (baseColor.a < 0.15) discard;
#else
		if (twig > 0.5 ? baseColor.a < mix(0.46, 0.16, min(level / 4.0, 1.0)) : baseColor.a < 0.2 || baseColor.a * (1.0 + level * 0.3) * (1.0 - fallen) < 0.42) discard;
#endif
	}
#endif
	vec3 turned = pick < 0.4 ? vec3(1.25, 0.72, 0.16) : pick < 0.75 ? vec3(1.2, 0.48, 0.13) : vec3(0.95, 0.27, 0.13);
	baseColor.rgb = mix(baseColor.rgb, mix(vec3(1.0, 0.72, 0.80), vec3(1.0, 0.95, 0.96), step(0.4, pick)) * min(light * 1.9, 1.05), fruit * smoothstep(0.25, 0.8, scSeason.x) * 0.92);
	leaf += fruit * (1.0 - step(0.001, scSeason.x));
	baseColor.rgb = mix(baseColor.rgb, turned * light * 1.15, leaf * scSeason.z);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.84, 0.64, 0.46) * light, leaf * scSeason.w * 0.85);
	baseColor.rgb = mix(baseColor.rgb, vec3(1.1, 0.8, 0.42) * light, grass * max(scSeason.z, scSeason.y * 0.6) * 0.6);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.78, 1.12, 0.45) * light, (leaf + grass) * scSeason.x * 0.35);
#if !defined(SCKEYED)
	{
		// close up, stone, wood, plaster and thatch have a grain, pits and streaks where water has run down
		vec3 ax = dFdx(vPositionW), ay = dFdy(vPositionW);
		float near = 1.0 - smoothstep(0.45, 1.6, max(length(ax), length(ay)));
		if (near > 0.0) {
			vec3 side = abs(normalW);
			vec2 q = side.y > 0.6 ? vPositionW.xz : side.x > side.z ? vPositionW.zy : vPositionW.xy;
			float grain = scGrit(q / 0.8) * 0.45 + scGrit(q / 2.1 + 7.0) * 0.35 + scGrit(q / 5.5 + 3.0) * 0.2;
			float streak = scGrit(vec2(q.x / 2.4, q.y / 19.0 + 5.0)) * (1.0 - smoothstep(0.3, 0.7, side.y));
			baseColor.rgb *= 1.0 + near * ((grain - 0.5) * 0.42 - max(0.0, streak - 0.55) * 0.55);
			vec3 across = cross(ay, normalW), along = cross(normalW, ax);
			float area = dot(ax, across);
			vec3 tilt = -sign(area) * (dFdx(grain) * across + dFdy(grain) * along) * 0.9 * near / max(abs(area), 0.0001);
			normalW = normalize(normalW + tilt * min(1.0, 0.55 / max(length(tilt), 0.0001)));
		}
	}
#endif
	// rain darkens walls and leaves; roofs and stones shine at a flat angle
	float wet = scWet(vPositionW.xz);
	baseColor.rgb *= 1.0 - 0.34 * wet;
	float glance = 1.0 - max(dot(viewDirectionW, normalW), 0.0);
	float cloud = scCloud(vPositionW.xz);
	if (wet > 0.0) {
		baseColor.rgb += scSky(vPositionW.xz) * wet * max(normalW.y, 0.0) * (0.05 + 0.55 * glance * glance * glance);
		// the sun comes back from what is wet
		vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
		baseColor.rgb += vec3(1.0, 0.94, 0.82) * wet * scSun.z * pow(max(dot(normalW, normalize(toSun + viewDirectionW)), 0.0), 42.0) * 0.6 * (1.0 - cloud);
	}
#if defined(SCKEYED)
	float lain = scSnow(vPositionW.xz), snow = lain * smoothstep(0.05, 0.5, normalW.y);
#else
	float lain = scSnow(vPositionW.xz), snow = 0.0;
	if (lain > 0.0) {
		vec3 lies = normalize(vNormalW);
		// none stays on a wall
		if (lies.y > 0.30) {
			float drift = scGrit(vPositionW.xz / 5.2 + vPositionW.y / 7.0) * 0.62 + scGrit(vPositionW.xz / 1.7 - vPositionW.y / 2.6) * 0.38;
			snow = lain * smoothstep(0.30, 0.55, lies.y) * smoothstep(0.10, 0.27, drift + (lies.y - 0.70) * 0.7 + (lain - 0.9) * 0.5);
			normalW = normalize(mix(normalW, lies + vec3(drift - 0.5, 0.0, 0.5 - drift) * 0.22, snow * 0.92));
		} else normalW = normalize(normalW);
	}
#endif
#if defined(SCKEYED)
	// snow lies on twigs and needles in clumps, and the dark of the tree shows between them
	if (snow > 0.0) {
	float clump = scGrit(vPositionW.xz / 4.5 + vPositionW.y / 6.0) * 0.6 + scGrit(vPositionW.xz / 1.7 - vPositionW.y / 2.3) * 0.4;
#if SCWILD == 2
	snow *= 0.55;
#endif
	snow *= 1.0 - 0.6 * twig;
	snow *= smoothstep(0.30, 0.62, clump * 0.75 + light * 0.55);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.86, 0.91, 0.98) * clamp(0.62 + light * 0.9, 0.0, 1.05), snow * 0.84);
	}
#else
	baseColor.rgb = mix(baseColor.rgb, vec3(0.92, 0.95, 1.0), snow * 0.95);
#endif
#if defined(SCWILD) && SCWILD != 1
	// thin twigs cover only a part of what is behind them
#if SCWILD == 2
	twig = 1.0;
#endif
	baseColor.rgb = mix(baseColor.rgb, mix(vec3(0.44, 0.39, 0.25), vec3(0.62, 0.62, 0.66), lain), twig * (1.0 - smoothstep(0.05, 0.48, baseColor.a)) * 0.55);
#endif
	baseColor.rgb *= 1.0 - cloud * 0.36;
}
//@ season.ubo
vec4 scSeason;
vec4 scSun;
vec2 scHalf;
float scTime;
//@ band.fragment.CUSTOM_FRAGMENT_DEFINITIONS
uniform sampler2D rbDistance;
//@ band.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
{
	float away = texture(rbDistance, vPositionW.xz / vec2(17900.0, 13420.0) + 0.5).r * 639.3;
	float band = 1.0 - smoothstep(rbShape.x * 0.12, rbShape.x, away);
	alpha *= mix(0.22, 1.0, smoothstep(70.0, 150.0, rbShape.x)) * mix(rbShape.y, 1.0 + 0.35 * (1.0 - rbShape.y), band * band * (1.0 - rbShape.y) + rbShape.y * band);
}
//@ band.ubo
vec2 rbShape;
//@ march.vertex.CUSTOM_VERTEX_UPDATE_POSITION
#ifdef VERTEXCOLOR
	if (color.a < 0.99) {
		float beat = scBeat * 6.5 + color.a * 9.0;
		positionUpdated.y += abs(sin(beat)) * 1.1;
		positionUpdated.x += sin(beat) * 0.03 * positionUpdated.y;
	}
#endif
//@ march.ubo
float scBeat;
//@ shine.fragment.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR
#ifdef DIFFUSE
{
	vec3 look = texture(diffuseSampler, vDiffuseUV).rgb;
	vec3 hue = look / max(max(look.r, look.g), max(look.b, 0.02));
	float steel = smoothstep(0.985, 1.0, hue.b) * smoothstep(0.86, 0.93, hue.r) * (1.0 - smoothstep(0.982, 0.998, hue.r)) * smoothstep(0.14, 0.4, look.g);
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	float gleam = max(dot(normalW, normalize(toSun + viewDirectionW)), 0.0);
	float rim = 1.0 - max(dot(normalW, viewDirectionW), 0.0);
	// polished steel mirrors the sky above and the dark ground below
	color.rgb = mix(color.rgb, color.rgb * mix(0.55, 1.35, smoothstep(-0.2, 0.7, reflect(-viewDirectionW, normalW).y)), steel * 0.8);
	color.rgb += steel * scSun.z * vec3(1.0, 0.95, 0.84) * (pow(gleam, 24.0) * 0.8 + pow(gleam, 160.0) * 3.2);
	color.rgb += (1.0 - steel) * color.rgb * rim * rim * rim * 0.35;
}
#endif
//@ shine.ubo
vec4 scSun;
//@ wind.vertex.CUSTOM_VERTEX_DEFINITIONS
out float vScFold;
//@ wind.vertex.CUSTOM_VERTEX_UPDATE_POSITION
vScFold = 1.0;
{
	
#ifdef VERTEXCOLOR
	float from = (color.a - 0.05) / 0.9 * 160.0 - 80.0;
	float t = color.a < 0.99 ? clamp((positionUpdated.z - from) / 14.0, 0.0, 1.3) : 0.0;
#else
	float t = 0.0;
#endif
	float way = t * 25.0; float size = 0.55;
	if (t > 0.0) {
		float own = 0.0;
#ifdef INSTANCES
		own = fract(sin(dot(world3.xz, vec2(0.129898, 0.78233))) * 437.5853) * 6.283;
#endif
		// gusts lift the cloth, lulls let it droop
		float gust = 0.72 + 0.28 * sin(scWind * 0.62 + own) + 0.14 * sin(scWind * 1.7 + own * 2.0);
		float a = way * 0.36 - scWind * 6.2 + own;
		float b = way * 0.71 - scWind * 9.7 + own * 1.7 + positionUpdated.y * 0.10;
		float grown = smoothstep(0.0, 0.45, t) * (0.55 + 0.45 * t) * gust;
		float fold = (sin(a) * 2.3 + sin(b) * 0.75) * grown * size;
		float slope = (cos(a) * 0.83 + cos(b) * 0.53) * grown;
		positionUpdated.y += (sin(way * 0.20 - scWind * 3.9 + own) * 1.1 * t - (1.0 - gust) * 7.0 * t * t) * size;
		positionUpdated.x += fold; positionUpdated.z -= abs(fold) * 0.22 * t;
		vScFold = 1.0 + 0.36 * clamp(slope, -1.3, 1.0);
	}
}
//@ wind.fragment.CUSTOM_FRAGMENT_DEFINITIONS
in float vScFold;
//@ wind.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
baseColor.rgb *= vScFold;
//@ wind.ubo
float scWind;
//@ flag25.vertex.CUSTOM_VERTEX_DEFINITIONS
out float vScFold;
//@ flag25.vertex.CUSTOM_VERTEX_UPDATE_POSITION
vScFold = 1.0;
{
	float t = clamp(positionUpdated.x / SCFLAG, 0.0, 1.0); float way = t * 25.0; float size = SCFLAG / 25.0;
	if (t > 0.0) {
		float own = 0.0;
#ifdef INSTANCES
		own = fract(sin(dot(world3.xz, vec2(0.129898, 0.78233))) * 437.5853) * 6.283;
#endif
		// gusts lift the cloth, lulls let it droop
		float gust = 0.72 + 0.28 * sin(scWind * 0.62 + own) + 0.14 * sin(scWind * 1.7 + own * 2.0);
		float a = way * 0.36 - scWind * 6.2 + own;
		float b = way * 0.71 - scWind * 9.7 + own * 1.7 + positionUpdated.y * 0.10;
		float grown = smoothstep(0.0, 0.45, t) * (0.55 + 0.45 * t) * gust;
		float fold = (sin(a) * 2.3 + sin(b) * 0.75) * grown * size;
		float slope = (cos(a) * 0.83 + cos(b) * 0.53) * grown;
		positionUpdated.y += (sin(way * 0.20 - scWind * 3.9 + own) * 1.1 * t - (1.0 - gust) * 7.0 * t * t) * size;
		positionUpdated.z += fold; positionUpdated.x -= abs(fold) * 0.22 * t;
		vScFold = 1.0 + 0.36 * clamp(slope, -1.3, 1.0);
	}
}
//@ flag25.fragment.CUSTOM_FRAGMENT_DEFINITIONS
in float vScFold;
//@ flag25.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
baseColor.rgb *= vScFold;
//@ flag25.ubo
float scWind;
//@ mountain.vertex.CUSTOM_VERTEX_DEFINITIONS
in vec4 scTurn;
out vec4 vScTurn;
//@ mountain.vertex.CUSTOM_VERTEX_MAIN_END
vScTurn = scTurn;
//@ mountain.fragment.CUSTOM_FRAGMENT_DEFINITIONS
uniform sampler2D scClimate;
uniform sampler2D scRock;
in vec4 vScTurn;

float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scGrit(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the same for coarse patterns, read from a table. That repeats after 512 squares, so the map has to fit into them
uniform highp sampler2D scDice; // see sultanDice
float scNoise(vec2 p) {
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 h = texelFetch(scDice, ivec2(floor(p)) & 511, 0);
	vec2 k = mix(h.xz, h.yw, f.x);
	return mix(k.x, k.y, f.y);
}
// the clouds drifting by, 0..1
uniform highp sampler2D skies; // the clouds of this frame from above, see sultanSkies
float scClouds(vec2 p, float soft) {
	vec2 at = p / vec2(28000.0, 24000.0) + 0.5;
	float c;
	if (at.x > 0.001 && at.x < 0.999 && at.y > 0.001 && at.y < 0.999) c = textureLod(skies, at, 0.0).r;
	else {
		vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
		c = scGrit(q) * 0.55 + scGrit(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scGrit(q * 4.7 + 3.1) * 0.15;
	}
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}

float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}
//@ mountain.fragment.CUSTOM_FRAGMENT_UPDATE_ALPHA
alpha = smoothstep(0.03, 0.2, baseColor.b + (scGrit(vPositionW.xz / 13.0) - 0.5) * 0.1);
if (alpha < 0.02) discard;
//@ mountain.fragment.CUSTOM_FRAGMENT_UPDATE_DIFFUSE
{
	vec2 along = (baseColor.rg * 255.0 - 128.0) / 127.0 * 5.0;
	float rise = baseColor.b;
	vec2 slope = vec2(along.x * vScTurn.x + along.y * vScTurn.y, along.y * vScTurn.x - along.x * vScTurn.y);
	normalW = normalize(vec3(-slope.x, 1.0, -slope.y));
	vec3 p = vPositionW;
	float patchy = scNoise(p.xz / 46.0) * 0.6 + scGrit(p.xz / 17.0) * 0.4;

	vec3 side = pow(abs(normalW), vec3(3.0));
	side /= side.x + side.y + side.z;
	vec3 grain = texture(scRock, p.xz / 240.0).rgb * side.y + texture(scRock, p.zy / 240.0).rgb * side.x + texture(scRock, p.xy / 240.0).rgb * side.z;
	float crack = dot(grain, vec3(0.333)) / 0.40;
	vec3 stone = mix(vec3(0.56, 0.54, 0.53), vec3(0.64, 0.53, 0.42), vScTurn.w) * mix(1.0, crack, 0.9);
	stone *= 0.92 + 0.16 * step(0.5, fract(p.y / 34.0 + patchy * 0.7)); // layers in the rock

	// grass and scrub climb the gentle slopes
	float green = (1.0 - smoothstep(0.16, 0.46, rise + (patchy - 0.5) * 0.3)) * smoothstep(0.42, 0.72, normalW.y);
	vec3 turf = mix(vec3(0.40, 0.42, 0.24), vec3(0.31, 0.36, 0.20), patchy);
	turf = mix(turf, vec3(0.50, 0.38, 0.20), max(scSeason.z, scSeason.y * 0.5) * 0.7);
	turf = mix(turf, vec3(0.58, 0.48, 0.32), texture(scClimate, clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0)).r * 0.8);
	vec3 ground = mix(stone, turf, green * 0.85);

	// snow lies on the heights all year and comes down in winter; cliffs shed it
	float warm = texture(scClimate, clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0)).r;
	float above = rise * vScTurn.z;
	float over = above - (76.0 + 0.24 * vScTurn.z + warm * 45.0 - scSeason.w * 70.0 + scSeason.y * 14.0) + (patchy - 0.5) * 46.0;
	float snow = smoothstep(0.0, 18.0, over) * smoothstep(0.36, 0.56, normalW.y + over / 420.0);
	// in winter the whole range is white down to the foot; only the steepest rock stays bare
	float held = smoothstep(0.14, 0.38, normalW.y + (patchy - 0.5) * 0.22 + (crack - 1.0) * 0.12);
	snow = max(snow, max(scSnow(p.xz), smoothstep(0.1, 0.7, scSeason.w)) * held);
	ground = mix(ground, vec3(0.83, 0.87, 0.94), snow * 0.95);

	ground *= 0.8 + 0.2 * smoothstep(0.0, 0.45, rise);
	baseColor.rgb = ground * (1.0 - scCloud(p.xz) * 0.4);
}
//@ mountain.ubo
vec4 scSeason;
vec4 scSun;
vec2 scHalf;
float scTime;
//@ sultanOverlay.vert
in vec3 position;
#ifdef INSTANCES
in vec4 world0;
in vec4 world1;
in vec4 world2;
in vec4 world3;
#endif
uniform mat4 world;
uniform mat4 viewProjection;
void main(void) {
	mat4 finalWorld = world;
#ifdef INSTANCES
	finalWorld = world * mat4(world0, world1, world2, world3);
#endif
	gl_Position = viewProjection * finalWorld * vec4(position, 1.0);
}
//@ sultanOverlay.frag
layout(location = 0) out vec4 glFragColor;
uniform vec4 tint;
void main(void) { glFragColor = tint; }
