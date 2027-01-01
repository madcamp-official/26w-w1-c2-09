Shader "MochiChase/Prototype"
{
    Properties { _Color ("Color", Color) = (1, 1, 1, 1) }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            fixed4 _Color;
            struct Vertex { float4 position : POSITION; float3 normal : NORMAL; };
            struct Pixel { float4 position : SV_POSITION; half light : TEXCOORD0; };

            Pixel vert(Vertex input)
            {
                Pixel output;
                output.position = UnityObjectToClipPos(input.position);
                float3 normal = UnityObjectToWorldNormal(input.normal);
                output.light = .67 + .33 * saturate(dot(normal, normalize(float3(-.45, .85, -.55))));
                return output;
            }

            fixed4 frag(Pixel input) : SV_Target
            {
                return fixed4(_Color.rgb * input.light, 1);
            }
            ENDCG
        }
    }
}
