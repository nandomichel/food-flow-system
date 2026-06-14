# -*- coding: utf-8 -*-
"""
==============================================================================
                    FoodFlow - CLI de Desenvolvimento
==============================================================================
Este é um subsistema interativo para automatizar as tarefas de build, validação
e geração inteligente de metadados de publicação.

Utiliza a biblioteca oficial google-antigravity para comunicação transparente
e autenticação automática com o Gemini através das cotas do IDE.
==============================================================================
"""

import os
import sys
import subprocess
import asyncio

# Tenta importar a biblioteca do Google Antigravity para suporte a IA
ANTIGRAVITY_SUPPORT = False
try:
    from google.antigravity import Agent, LocalAgentConfig
    ANTIGRAVITY_SUPPORT = True
except ImportError:
    try:
        from antigravity import Agent, LocalAgentConfig
        ANTIGRAVITY_SUPPORT = True
    except ImportError:
        pass

def clear_screen():
    os.system('cls' if os.name == 'nt' else 'clear')

def print_header():
    print("======================================================================")
    print(" 🍔 FoodFlow - Painel Interativo de Automação para Desenvolvedores")
    print("======================================================================")
    status_ia = "✅ ATIVA" if ANTIGRAVITY_SUPPORT else "❌ INDISPONÍVEL (Instale via: pip install google-antigravity)"
    print(f" Suporte de IA do Antigravity SDK: {status_ia}")
    print("======================================================================")

def run_command(command, shell=True):
    print(f"\n🚀 Executando: {command}\n")
    try:
        result = subprocess.run(command, shell=shell, check=True, text=True)
        print("\n✅ Comando executado com sucesso!\n")
        return True
    except subprocess.CalledProcessError as e:
        print(f"\n❌ Erro ao executar comando: {e}\n")
        return False
    except FileNotFoundError:
        print("\n❌ Executável não encontrado. Verifique se as dependências estão no PATH.\n")
        return False

# Função assíncrona para conversar com o Agente do Antigravity SDK
async def ask_antigravity_agent(prompt):
    if not ANTIGRAVITY_SUPPORT:
        print("\n❌ Erro: O pacote 'google-antigravity' não está instalado neste ambiente.")
        print("Execute: pip install google-antigravity\n")
        return None
    
    print("🤖 Consultando a IA do Google Antigravity... (Aguarde)\n")
    try:
        config = LocalAgentConfig()
        async with Agent(config) as agent:
            response = await agent.chat(prompt)
            text = await response.text()
            return text
    except Exception as e:
        print(f"\n❌ Erro de comunicação com o Antigravity SDK: {e}\n")
        return None

def menu_validate_code():
    print_header()
    print(" [1] Rodar Validação de Sintaxe (validate.js)")
    print(" [2] Rodar Linter Simples de Tags HTML (Python)")
    print(" [3] Voltar")
    print("----------------------------------------------------------------------")
    op = input("Escolha uma opção: ").strip()
    
    if op == '1':
        print("\nVerificando se o Node.js está disponível...")
        run_command("node validate.js")
    elif op == '2':
        print("\nExecutando verificação de tags nas páginas HTML...")
        html_files = [f for f in os.listdir('.') if f.endswith('.html')]
        errors = 0
        for file in html_files:
            try:
                with open(file, 'r', encoding='utf-8') as f:
                    content = f.read()
                # Validação básica de balanceamento de tags básicas
                for tag in ['div', 'script', 'style', 'main', 'header']:
                    open_count = content.lower().count(f'<{tag}')
                    close_count = content.lower().count(f'</{tag}>')
                    if open_count != close_count:
                        print(f"⚠️ {file}: Divergência na tag <{tag}>! (Abertas: {open_count}, Fechadas: {close_count})")
                        errors += 1
            except Exception as e:
                print(f"❌ Erro ao ler {file}: {e}")
        if errors == 0:
            print("\n✅ Verificação estática local concluída. Nenhum erro óbvio de tags encontrado!")
        else:
            print(f"\n⚠️ Verificação estática concluída com {errors} alertas.")
    else:
        return

def menu_build_desktop():
    print_header()
    print(" 🖥️  Build para Desktop (Electron)")
    print(" Isso empacotará o FoodFlow em executáveis locais (.exe / AppImage).")
    print(" Certifique-se de ter rodado 'npm install' antes.")
    print("----------------------------------------------------------------------")
    confirm = input("Confirmar build para Desktop? (s/n): ").strip().lower()
    if confirm == 's':
        run_command("npm run electron-build")

def menu_cap_sync():
    print_header()
    print(" 🛵 Sincronização Mobile (Capacitor)")
    print(" Copia os arquivos HTML/JS/CSS locais para o diretório nativo do Android.")
    print("----------------------------------------------------------------------")
    confirm = input("Confirmar sincronização do Capacitor? (s/n): ").strip().lower()
    if confirm == 's':
        run_command("npx cap sync")

async def menu_ai_commit():
    print_header()
    print(" 🤖 IA: Gerar Mensagem de Commit Inteligente")
    print(" Analisa os arquivos modificados e gera uma mensagem de commit formatada.")
    print("----------------------------------------------------------------------")
    
    if not ANTIGRAVITY_SUPPORT:
        print("❌ Esta opção requer o 'google-antigravity' instalado.")
        input("\nPressione Enter para voltar...")
        return

    # Tenta obter o diff do git
    try:
        diff = subprocess.check_output("git diff --name-status", shell=True, text=True)
        if not diff.strip():
            print("ℹ️ Nenhuma alteração detectada no Git (git diff vazio).")
            diff = "Nenhum arquivo modificado no momento."
    except Exception:
        diff = "Não foi possível rodar o git diff (Git não instalado ou fora de um repositório)."

    prompt = (
        f"Analise a seguinte lista de arquivos modificados em nosso repositório:\n{diff}\n\n"
        "Com base nisso, escreva uma mensagem de commit de acordo com as boas práticas (Conventional Commits). "
        "Forneça um título curto de até 50 caracteres e uma descrição resumida em português."
    )
    
    result = await ask_antigravity_agent(prompt)
    if result:
        print("\n======================= SUGESTÃO DE COMMIT =======================")
        print(result.strip())
        print("==================================================================\n")
    
    input("Pressione Enter para voltar...")

async def menu_ai_summary():
    print_header()
    print(" 🤖 IA: Resumir Mudanças para o CHANGELOG")
    print(" Gera um resumo estruturado das últimas alterações para colar no CHANGELOG.md.")
    print("----------------------------------------------------------------------")
    
    if not ANTIGRAVITY_SUPPORT:
        print("❌ Esta opção requer o 'google-antigravity' instalado.")
        input("\nPressione Enter para voltar...")
        return

    try:
        diff_content = subprocess.check_output("git diff -U5", shell=True, text=True)
        # Limita o tamanho do diff para evitar estourar limites de tokens básicos
        if len(diff_content) > 10000:
            diff_content = diff_content[:10000] + "\n[Diff truncado...]"
        if not diff_content.strip():
            diff_content = "Nenhuma alteração recente no código encontrada pelo git."
    except Exception:
        diff_content = "Não foi possível obter o diff detalhado do Git."

    prompt = (
        f"Aqui está o diff das alterações recentes em nosso código:\n\n{diff_content}\n\n"
        "Com base neste diff, escreva um bloco de resumo estruturado em português para ser colado no CHANGELOG.md. "
        "Classifique as mudanças em Added (Adicionado), Fixed (Corrigido) ou Changed (Alterado)."
    )

    result = await ask_antigravity_agent(prompt)
    if result:
        print("\n==================== RESUMO PARA O CHANGELOG ====================")
        print(result.strip())
        print("==================================================================\n")
    
    input("Pressione Enter para voltar...")

async def menu_ai_store_metadata():
    print_header()
    print(" 🤖 IA: Gerar Metadados para a Google Play Store")
    print(" Escreve textos de publicação (descrições e release notes) baseados no CHANGELOG.md.")
    print("----------------------------------------------------------------------")
    
    if not ANTIGRAVITY_SUPPORT:
        print("❌ Esta opção requer o 'google-antigravity' instalado.")
        input("\nPressione Enter para voltar...")
        return

    # Lê o arquivo CHANGELOG
    changelog = ""
    if os.path.exists("CHANGELOG.md"):
        try:
            with open("CHANGELOG.md", "r", encoding="utf-8") as f:
                changelog = f.read()
            # Pega as primeiras linhas para simplificar
            changelog = "\n".join(changelog.split("\n")[:50])
        except Exception as e:
            changelog = f"Erro ao ler CHANGELOG.md: {e}"
    else:
        changelog = "Arquivo CHANGELOG.md não encontrado."

    prompt = (
        f"Abaixo está o conteúdo recente do nosso CHANGELOG.md:\n\n{changelog}\n\n"
        "Com base nessas atualizações, escreva os textos exigidos para a publicação do aplicativo "
        "FoodFlow na Google Play Store em português do Brasil:\n"
        "1. Descrição Curta (máximo 80 caracteres, persuasiva e direta).\n"
        "2. Descrição Longa (apresentando as funcionalidades para clientes e restaurantes).\n"
        "3. Notas de Versão / Release Notes (máximo 500 caracteres, informando as novidades da versão)."
    )

    result = await ask_antigravity_agent(prompt)
    if result:
        print("\n================== METADATOS DA GOOGLE PLAY ==================")
        print(result.strip())
        print("==============================================================\n")
        
    input("Pressione Enter para voltar...")

async def main_menu():
    while True:
        clear_screen()
        print_header()
        print(" [1] Validar Código e Páginas HTML")
        print(" [2] Compilar Versão Desktop (Electron)")
        print(" [3] Sincronizar App Mobile (Capacitor)")
        print(" [4] IA: Sugerir Mensagem de Commit")
        print(" [5] IA: Resumir Mudanças para CHANGELOG")
        print(" [6] IA: Gerar Metadados Google Play Store")
        print(" [7] Sair")
        print("======================================================================")
        op = input("Selecione uma opção: ").strip()
        
        if op == '1':
            clear_screen()
            menu_validate_code()
        elif op == '2':
            clear_screen()
            menu_build_desktop()
            input("Pressione Enter para continuar...")
        elif op == '3':
            clear_screen()
            menu_cap_sync()
            input("Pressione Enter para continuar...")
        elif op == '4':
            clear_screen()
            await menu_ai_commit()
        elif op == '5':
            clear_screen()
            await menu_ai_summary()
        elif op == '6':
            clear_screen()
            await menu_ai_store_metadata()
        elif op == '7':
            print("\nSaindo. Bom desenvolvimento! 🍔🚀\n")
            break

if __name__ == "__main__":
    try:
        asyncio.run(main_menu())
    except KeyboardInterrupt:
        print("\n\nSaindo da CLI de forma segura. Bom desenvolvimento! 🍔🚀\n")
