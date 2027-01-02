// 바닥에 눌러 그린 고양이 메시를 어둡게 칠한다. 몸과 다리가 겹친 곳이 두 번 진해지지 않게 스텐실로 한 번만 칠한다.
Shader "Sseudam/SkytrailShadow"
{
    Properties
    {
        _Bend ("Tail bend in radians", Float) = 0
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

            float _Bend;

            // 꼬리는 고양이 셰이더(SkytrailFur)와 똑같이 휜다.
            float4 vert(float4 position : POSITION, float2 uv : TEXCOORD0) : SV_POSITION
            {
                float turn = _Bend * uv.y * (.35 + .65 * uv.y), s = sin(turn), c = cos(turn);
                position.xz = float2(c * position.x + s * position.z, c * position.z - s * position.x);
                return UnityObjectToClipPos(position);
            }

            fixed4 frag() : SV_Target { return fixed4(.07, .11, .09, .42); }
            ENDCG
        }
    }
}
