// 바닥에 눌러 그린 고양이 메시를 어둡게 칠한다. 몸과 다리가 겹친 곳이 두 번 진해지지 않게 스텐실로 한 번만 칠한다.
Shader "Sseudam/SkytrailShadow"
{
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

            float4 vert(float4 position : POSITION) : SV_POSITION { return UnityObjectToClipPos(position); }
            fixed4 frag() : SV_Target { return fixed4(.07, .11, .09, .42); }
            ENDCG
        }
    }
}
