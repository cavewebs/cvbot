<?php

defined('BASEPATH') OR exit('No direct script access allowed');
use \GuzzleHttp\Client;
use \Psr\Http\Message\ServerRequestInterface as Request;
use \Psr\Http\Message\ResponseInterface as Response;

class Dashboard extends My_Controller {

	public function __construct() {
    parent::__construct();
    $this->load->model('Main_model');
        $this->is_restricted();
    // $client = new \GuzzleHttp\Client();
  }

 //  public function callit(){
 //  	$url = "";
 //  	$header = array('headers'=> '','X-auth-Token'=>'','X-Response-Control: full');
	// $response = $client->get($url,$header);
	// $json = json_decode($response->getBody(true));
 //  }

	public function profile() {
    $user = $this->db->get_where('users', array('user_email'=>$this->session->demail))->row();
    $data['user'] = $user;
    $data['cardDetails'] = $this->db->get_where('user_cards', array('uc_userid'=>$user->user_id))->result();
		$data['subscriptions'] = $this->db->get_where('subscriptions', array('s_userid'=>$user->user_id))->row();

		$this->header($this->site_name." | User Profile");
		$this->load->view('dashboard', $data);
		$this->load->view('footer');
	}

	public function start_payment() {
		$this->load->helper('form');
		$amt = $this->input->post('amt', true);
		$trx = $this->input->post('trx', true);
		$userid = $this->input->post('userid', true);
		if($this->db->insert('subscriptions', array('s_userid'=>$userid, 's_ref'=>$trx, 's_amt'=>$amt))){
			echo "true";
		}
	}
	
	public function payment() {
		$user= $this->db->get_where('users', array('user_email'=>$this->session->demail))->row();
		$data['user'] = $user;		
		$data['trx_ref'] = "QCV-".$user->user_id."-".time();
		$this->header($this->site_name." | Upgrade your Account ");
		$this->load->view('upgrade', $data);
		$this->load->view('footer');
		
	}


	public function verify() {
		//$this->header('Forgot Password');
		$data['site_name'] = $this->site_name;
		$this->form_validation->set_rules('code', 'Verification code', 'required|min_length[8]');
		//$this->form_validation->set_rules('password', 'Password', 'trim|required');
		if ($this->form_validation->run()) {
			if ($this->Main_model->verify_code()) {
		$this->session->set_flashdata("msg","Account Verified  successfully."); 
		redirect(site_url('dashboard'));
			}else {
				$this->session->set_flashdata("error","Could not verify your Account; Did you enter the correct Code?"); 
			}
		}
			   	$this->header($this->site_name.' | Verify your accout');

			$this->load->view('verify', $data);
		
	   	$this->load->view('footer');

		}
		
}