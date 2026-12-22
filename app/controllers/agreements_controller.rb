class AgreementsController < ApplicationController
  skip_before_action :require_accepted_agreements

  def show
    @agreement = current_user.agreement || current_user.build_agreement
  end

  def update
    @agreement = current_user.agreement || current_user.build_agreement

    if @agreement.accept(agreement_params)
      if @agreement.complete?
        redirect_to boards_path, notice: "Thanks! Your agreements are saved. ✅"
      else
        redirect_to agreements_path, notice: "Selections saved."
      end
    else
      render :show, status: :unprocessable_entity
    end
  end

  private

  def agreement_params
    params.require(:agreement).permit(:terms_conditions, :privacy)
  end
end
