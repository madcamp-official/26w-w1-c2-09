using System;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

public sealed partial class MochiChaseGame
{
    [Serializable]
    private sealed class PartyActor
    {
        public float x;
        public float z;
        public float yaw;
        public float stamina;
        public float height;
    }

    [Serializable]
    private sealed class PartyState
    {
        public PartyActor sitter;
        public PartyActor cat;
        public bool active;
        public float remainingMs;
        public float countdownMs;
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void MochiPartyReady();
    [DllImport("__Internal")] private static extern void MochiPartyInput(float x, float z, int down, int sprint);
    [DllImport("__Internal")] private static extern void MochiChaseQuestResult(int score);
#endif

    private bool partyMode;
    // 마을 퀘스트로 열면 라운드가 끝날 때 점수를 한 번 웹으로 보내고 다시 시작하지 않는다.
    private bool questMode;
    private bool questReported;
    private bool playingCat;
    private bool partyInputPaused;
    private bool hadPartyInput;
    private bool lastPartyDown;
    private bool lastPartySprint;
    private float partyTapUntil;
    private float nextPartyInput;
    private PartyState partyState;

    private void ReadPartyRole()
    {
        if (!Uri.TryCreate(Application.absoluteURL, UriKind.Absolute, out var uri)) return;
        questMode = uri.Query == "?quest=chase";
        playingCat = uri.Query == "?party=cat";
        partyMode = playingCat || uri.Query == "?party=sitter";
    }

    private void StartPartyView()
    {
        sitter.enabled = false;
        sitter.transform.position = new Vector3(5.35f, .016f, 1.8f);
        mochi.position = new Vector3(6.65f, 0, 4.7f);
        chaseCamera.ResetView();
        Animate();
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiPartyReady();
#endif
    }

    [Preserve]
    public void ApplyPartyState(string json)
    {
        if (!partyMode) return;
        var next = JsonUtility.FromJson<PartyState>(json);
        if (next?.cat == null || next.sitter == null) return;
        bool active = partyState?.active ?? false;
        if (partyState == null)
        {
            MovePartyActor(sitter.transform, next.sitter, 1);
            MovePartyActor(mochi, next.cat, 1);
        }
        partyState = next;
        if (active != next.active) ReleasePartyInput();
    }

    private static float MovePartyActor(Transform actor, PartyActor frame, float blend)
    {
        var before = actor.position;
        var target = new Vector3(frame.x, before.y, frame.z);
        if ((target - before).sqrMagnitude > .49f)
        {
            actor.SetPositionAndRotation(target, Quaternion.Euler(0, frame.yaw, 0));
            return 0;
        }
        actor.position = Vector3.Lerp(before, target, blend);
        actor.rotation = Quaternion.Slerp(actor.rotation, Quaternion.Euler(0, frame.yaw, 0), blend);
        return Vector3.Distance(before, actor.position);
    }

    private void UpdatePartyView(bool tapped)
    {
        if (partyState == null) return;
        var blend = 1 - Mathf.Exp(-24 * Time.unscaledDeltaTime);
        float sitterDistance = MovePartyActor(sitter.transform, partyState.sitter, blend);
        float catDistance = MovePartyActor(mochi, partyState.cat, blend);
        sitterHeight = Mathf.Lerp(sitterHeight, partyState.sitter.height, blend);
        catHeight = Mathf.Lerp(catHeight, partyState.cat.height, blend);
        Animate(sitterDistance, catDistance);

        if (!partyState.active || !Application.isFocused) return;
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            partyInputPaused = !partyInputPaused;
            ReleasePartyInput();
            return;
        }
        if (partyInputPaused)
        {
            if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter)) partyInputPaused = false;
            return;
        }
        chaseCamera.ReadLookInput();
        bool space = Input.GetKey(KeyCode.Space);
        bool jump = tapped || (spaceArmed && Input.GetKeyDown(KeyCode.Space));
        if (!space) spaceArmed = true;
        int right = (Input.GetKey(KeyCode.RightArrow) ? 1 : 0) - (Input.GetKey(KeyCode.LeftArrow) ? 1 : 0);
        int forward = (Input.GetKey(KeyCode.UpArrow) ? 1 : 0) - (Input.GetKey(KeyCode.DownArrow) ? 1 : 0);
        var direction = chaseCamera.MoveDirection(right + touchMove.x, forward + touchMove.y);
        // Keep a brief tap long enough for the network input interval.
        if (jump) partyTapUntil = Time.unscaledTime + .12f;
        bool down = Time.unscaledTime < partyTapUntil;
        bool sprint = SprintHeld();
        bool hasInput = direction.sqrMagnitude > 0 || down || sprint;
        if (!hasInput)
        {
            if (hadPartyInput) SendPartyInput(Vector3.zero, false, false);
        }
        else if (!hadPartyInput || down != lastPartyDown || sprint != lastPartySprint || Time.unscaledTime >= nextPartyInput)
        {
            SendPartyInput(direction, down, sprint);
            nextPartyInput = Time.unscaledTime + .05f;
        }
        hadPartyInput = hasInput;
        lastPartyDown = down;
        lastPartySprint = sprint;
    }

    private void ReleasePartyInput()
    {
        Input.ResetInputAxes();
        chaseCamera?.CancelLook();
        spaceArmed = false;
        ClearTouchInput();
        if (hadPartyInput) SendPartyInput(Vector3.zero, false, false);
        hadPartyInput = false;
        lastPartyDown = false;
        lastPartySprint = false;
    }

    private static void SendPartyInput(Vector3 direction, bool down, bool sprint)
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiPartyInput(Mathf.Clamp(direction.x, -1, 1), Mathf.Clamp(direction.z, -1, 1), down ? 1 : 0, sprint ? 1 : 0);
#endif
    }

    private void DrawPartyHud()
    {
        if (partyState == null) return;
        var roundTime = partyState.remainingMs / 1_000;
        GUI.Box(new Rect(18, 12, 844, 52), "");
        GUI.Label(new Rect(34, 25, 165, 29), $"남은 시간  {Mathf.CeilToInt(roundTime)}초");
        DrawStamina(new Rect(325, 25, 230, 26), playingCat ? partyState.cat.stamina : partyState.sitter.stamina);
        GUI.Label(new Rect(700, 25, 135, 29), playingCat ? "고양이" : "집사");

        if (!partyState.active || partyInputPaused)
        {
            var message = partyState.countdownMs > 0 ? $"준비  {Mathf.CeilToInt(partyState.countdownMs / 1_000)}"
                : partyInputPaused ? "내 조작 쉬기 · Enter로 돌아오기" : "두 사람의 연결을 기다리는 중";
            var center = new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = 22 };
            GUI.Box(new Rect(234, 227, 412, 70), "");
            GUI.Label(new Rect(234, 227, 412, 70), message, center);
            return;
        }

        DrawMochiIndicator();
        var hint = playingCat ? "집사와 닿지 않게 도망치세요." : "모찌에게 닿으면 잡아요.";
        GUI.Box(new Rect(18, 491, 844, 46), "");
        GUI.Label(new Rect(34, 501, 440, 30), hint);
    }
}
