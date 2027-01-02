// 바닥에 눌러 그린 고양이 메시를 어둡게 칠한다. 몸과 다리가 겹친 곳이 두 번 진해지지 않게 스텐실로 한 번만 칠한다.
Shader "Sseudam/SkytrailShadow"
{
    Properties
    {
        _Bend ("Tail bend in radians", Vector) = (0, 0, 0, 0)
        _Wave ("Tail wave size and phase", Vector) = (0, 0, 0, 0)
    }
    SubShader
    {
        Tags { "Queue"="Transparent-100" "RenderType"="Transparent" }
        Pass
        {
            Cull Off
            ZWrite Off
            Offset -1, -1
            Blend SrcAlpha OneMinusSrcAlpha, Zero One
            Stencil { Ref 1 Comp NotEqual Pass Replace }

            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            #include "SkytrailTail.cginc"

            // 꼬리는 고양이 셰이더(SkytrailFur)와 똑같이 휜다.
            float4 vert(float4 position : POSITION, float2 uv : TEXCOORD0, float4 spine : TEXCOORD1) : SV_POSITION
            {
                float3 normal = 0;
                BendTail(position.xyz, normal, uv.y, spine);
                return UnityObjectToClipPos(position);
            }

            fixed4 frag() : SV_Target { return fixed4(.07, .11, .09, .42); }
            ENDCG
        }
    }
}
