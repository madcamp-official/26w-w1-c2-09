Shader "Sseudam/SkytrailFur"
{
    Properties
    {
        _Color ("Coat color", Color) = (1, 1, 1, 1)
        _Accent ("Marking color", Color) = (.4, .25, .15, 1)
        _Pattern ("Coat pattern", Float) = 0
        _Gloss ("Gloss", Float) = 0
        _Root ("Root color", Color) = (1, 1, 1, 1)
        _RootBlend ("Root blend", Float) = 0
        _RootCentre ("Root body centre and reach", Vector) = (0, 0, 0, 0)
        _RootCurve ("Root body curvature", Vector) = (1, 1, 1, 0)
        _Bend ("Tail bend in radians", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "UnityCG.cginc"

            fixed4 _Color, _Accent, _Root;
            half _Pattern, _Gloss, _RootBlend;
            float _Bend;
            float4 _RootCentre, _RootCurve;

            struct Vertex
            {
                float4 position : POSITION;
                float3 normal : NORMAL;
                float2 uv : TEXCOORD0;
            };

            struct Pixel
            {
                float4 position : SV_POSITION;
                float3 local : TEXCOORD0;
                float3 world : TEXCOORD1;
                half3 normal : TEXCOORD2;
                half2 along : TEXCOORD3;
                UNITY_FOG_COORDS(4)
            };

            Pixel vert(Vertex input)
            {
                Pixel output;
                if (_RootCentre.w > 0)
                {
                    // 뿌리에서는 붙어 있는 몸 타원체의 방향을 쓰고 끝으로 가며 제 방향으로 돌아온다.
                    float3 body = normalize(_RootCurve.xyz * (input.position.xyz - _RootCentre.xyz));
                    input.normal = lerp(body, normalize(input.normal), smoothstep(_RootCentre.w * .35, _RootCentre.w, input.uv.y));
                }
                // 꼬리는 뿌리를 두고 끝으로 갈수록 더 돌려 채찍처럼 휘게 한다.
                float turn = _Bend * input.uv.y * (.35 + .65 * input.uv.y), s = sin(turn), c = cos(turn);
                input.position.xz = float2(c * input.position.x + s * input.position.z, c * input.position.z - s * input.position.x);
                input.normal.xz = float2(c * input.normal.x + s * input.normal.z, c * input.normal.z - s * input.normal.x);
                output.position = UnityObjectToClipPos(input.position);
                output.local = input.position.xyz;
                output.world = mul(unity_ObjectToWorld, input.position).xyz;
                output.normal = UnityObjectToWorldNormal(input.normal);
                output.along = input.uv;
                UNITY_TRANSFER_FOG(output, output.position);
                return output;
            }

            half band(float angle)
            {
                half width = max(.22, fwidth(angle) * .4);
                return smoothstep(.48 - width, .48 + width, sin(angle));
            }

            // 가장자리가 물결치는 둥근 얼룩
            half patch(float3 p, float3 centre, float3 radius)
            {
                float wave = .10 * sin(p.x * 17 + p.z * 11) + .08 * sin(p.y * 19 - p.z * 13);
                return smoothstep(1.06, .94, length((p - centre) / radius) + wave);
            }

            fixed4 frag(Pixel input) : SV_Target
            {
                float3 localPosition = input.local;
                half marked = 0;
                if (_Pattern == 1)
                    marked = band(localPosition.z * 31 + localPosition.x * localPosition.x * 20 + localPosition.y * 2)
                        * smoothstep(-.30, .26, localPosition.y);
                else if (_Pattern == 2)
                    marked = band(localPosition.x * 27 + localPosition.y * 3) * smoothstep(.04, .33, localPosition.y) * .73;
                else if (_Pattern == 3)
                    marked = max(band(input.along.y * 35) * .68 * smoothstep(.10, .22, input.along.y), smoothstep(.83, .98, input.along.y) * .44);
                else if (_Pattern == 4)
                    marked = smoothstep(.16, .48, localPosition.z - abs(localPosition.x) * .24 - max(0, localPosition.y) * .52);
                else if (_Pattern == 5)
                    // 이마에서 입으로 넓어지는 흰 줄을 남기고 눈가만 진하게 한다.
                    marked = smoothstep(.02, .34, localPosition.z - max(0, -localPosition.y) * .5)
                        * smoothstep(.01, .09, abs(localPosition.x) - .035 - max(0, .16 - localPosition.y) * .42);

                else if (_Pattern == 9)
                    // 귓바퀴 앞면 안쪽만 살색이고 테두리로 갈수록 털색이 된다.
                    marked = smoothstep(.42, .14, input.along.x) * smoothstep(.95, .62, input.along.y) * smoothstep(.30, .62, input.along.y);

                half3 fur = lerp(_Root.rgb, _Color.rgb, max(1 - _RootBlend, smoothstep(.10, .52, input.along.y)));
                half3 coat = lerp(fur, _Accent.rgb, marked);
                if (_Pattern > 5.5 && _Pattern < 8.5)
                {
                    // 삼색: 흰 바탕에 _Accent(주황)와 검은 얼룩을 서로 어긋나게 얹는다.
                    half orange, black;
                    if (_Pattern < 6.5)
                    {
                        orange = max(patch(localPosition, float3(-.30, .30, .16), float3(.34, .36, .24)),
                            patch(localPosition, float3(.26, .34, -.27), float3(.34, .36, .20)));
                        black = max(patch(localPosition, float3(.34, .26, .10), float3(.26, .32, .17)),
                            patch(localPosition, float3(-.28, .28, -.28), float3(.32, .36, .17)));
                    }
                    else if (_Pattern < 7.5)
                    {
                        orange = patch(localPosition, float3(.33, .34, .06), float3(.30, .40, .52));
                        black = patch(localPosition, float3(-.34, .36, .02), float3(.29, .34, .50));
                    }
                    else
                    {
                        orange = smoothstep(.20, .25, input.along.y);
                        black = smoothstep(.58, .63, input.along.y);
                    }
                    coat = lerp(lerp(_Color.rgb, _Accent.rgb, orange), half3(.075, .064, .060), black);
                }
                float grain = dot(localPosition, float3(94, 172, 79)) + 1.7 * sin(dot(localPosition, float3(45, -25, 53)));
                half fineFur = sin(grain) * (1 - saturate(fwidth(grain) * .38)) * (1 - _Gloss);
                coat *= 1 + fineFur * .028;

                half3 normal = normalize(input.normal);
                half3 eye = normalize(_WorldSpaceCameraPos.xyz - input.world);
                const half3 key = half3(-.42, .83, .36);
                const half3 fill = half3(.42, .30, -.86);
                half diffuse = .57 + .34 * saturate(dot(normal, key)) + .17 * saturate(dot(normal, fill));
                half rim = 1 - saturate(dot(normal, eye));
                half gloss = pow(saturate(dot(normal, normalize(key + eye))), lerp(13, 28, _Gloss)) * lerp(.045, .34, _Gloss);
                fixed4 color = fixed4(coat * (diffuse + .12 * rim * rim) + gloss * half3(1, .91, .79), 1);
                UNITY_APPLY_FOG(input.fogCoord, color);
                return color;
            }
            ENDCG
        }
    }
}
